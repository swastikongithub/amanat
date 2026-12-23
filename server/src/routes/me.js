import { Router } from 'express'
import { z } from 'zod'
import { BACKGROUNDS } from '../config/rules.js'
import { todayInIndia } from '../domain/dates.js'
import { requireUser } from '../middleware/access.js'
import { COOKIE } from '../middleware/session.js'
import { Activity } from '../models/Activity.js'
import { Case } from '../models/Case.js'
import { Evidence } from '../models/Evidence.js'
import { Job } from '../models/Job.js'
import { OwnerClaim } from '../models/OwnerClaim.js'
import { OwnerFile } from '../models/OwnerFile.js'
import { OwnerWords } from '../models/OwnerWords.js'
import { Payment } from '../models/Payment.js'
import { Answer, Question } from '../models/Question.js'
import { Stay } from '../models/Stay.js'
import { ReviewVote, StudentReview } from '../models/StudentReview.js'
import { Suggestion } from '../models/Suggestion.js'
import { showCase } from '../services/cases.js'
import { removeEverything, removeFiles } from '../services/files.js'
import { forgetCases } from '../services/publish.js'
import { showFile } from './stays.js'

const colour = z.string().regex(/^#[0-9a-f]{6}$/i)
const settings = z.strictObject({
  background: z.strictObject({ name: z.enum(BACKGROUNDS), colours: z.array(colour).length(3).optional() })
    .refine((b) => b.name !== 'My colours' || b.colours, { path: ['colours'] }),
  reminders: z.strictObject({ rent: z.boolean(), notice: z.boolean(), refund: z.boolean() }),
  keepProof: z.boolean(),
}).partial()

const showUser = (user) => ({ name: user.name, email: user.email, language: user.language, background: { name: user.background.name, colours: user.background.colours }, reminders: { rent: user.reminders.rent, notice: user.reminders.notice, refund: user.reminders.refund }, keepProof: user.keepProof })

export function meRoutes({ env, files, now }) {
  const router = Router()
  router.get('/', async ({ user, staff }, res) => res.json({
    user: user?.consentAt ? showUser(user) : null,
    staff: staff && { name: staff.user.name, role: staff.role },
    devSignIn: env.ALLOW_DEV_SIGNIN,
    ratings: env.PUBLIC_RATINGS,
    owner: !!user?.consentAt && !!await OwnerClaim.exists({ user: user._id, status: 'verified' }),
  }))
  router.use(requireUser)

  router.put('/settings', async (req, res) => {
    await req.user.set(settings.parse(req.body)).save()
    res.json({ ok: true })
  })

  // Everything we have about this person, in one file.
  router.get('/data', async (req, res) => {
    const [stays, proof, payments, cases, reviews, questions, answers, claims, suggestions] = await Promise.all([
      Stay.find({ student: req.user._id }).populate('building', 'name area').lean(),
      Evidence.find({ student: req.user._id }).lean(),
      Payment.find({ student: req.user._id }, '-student -evidence -checked -__v -_id').lean(),
      Case.find({ student: req.user._id }),
      StudentReview.find({ student: req.user._id }, 'scores text when status createdAt -_id').lean(),
      Question.find({ user: req.user._id }, 'text createdAt -_id').lean(),
      Answer.find({ stay: { $in: await Stay.distinct('_id', { student: req.user._id }) } }, 'text createdAt -_id').lean(),
      OwnerClaim.find({ user: req.user._id }, 'name role status sentAt verifiedAt -_id').lean(),
      Suggestion.find({ user: req.user._id }, 'name area type landmark howKnown status createdAt -_id').lean(),
    ])
    const { googleId, __v, _id, ...account } = req.user.toObject()
    res.set('Content-Disposition', 'attachment; filename="amanat-my-data.json"').json({
      madeAt: new Date(now()),
      account,
      stays: stays.map(({ student, building, verification, __v: version, _id: id, ...stay }) => ({
        // Who checked it and how they decided stays between staff.
        ...stay, proof: verification?.status, proofReason: verification?.reason, pg: building && { name: building.name, area: building.area }, files: proof.filter((f) => f.stay.equals(id)).map(showFile), payments: payments.filter((p) => p.stay.equals(id)), case: showCase(cases.find((c) => c.stay.equals(id)), stay, todayInIndia(now())),
      })),
      reviews,
      questions,
      answers,
      claims,
      suggestions,
    })
  })

  // Who, other than the student, opened their files.
  router.get('/looks', async (req, res) => {
    const looks = await Activity.find({ student: req.user._id, action: 'opened_file' }).sort('-at').limit(200).lean()
    res.json({ looks: looks.map(({ at, role, detail, reason }) => ({ at, role, file: detail, reason })) })
  })

  router.delete('/', async (req, res, next) => {
    z.strictObject({ sure: z.literal(true) }).parse(req.body)
    const mine = { student: req.user._id }
    // Files go first. If that fails half-way, the account is still there and the student can try again.
    await removeEverything(files, await Stay.distinct('_id', mine))
    await forgetCases({ files }, req.user._id, todayInIndia(now()))
    await Job.deleteMany({ user: req.user._id })
    // As the owner of a PG: the replies stay with the cases, the claim and the receipts go.
    await removeFiles(files, await OwnerFile.find({ owner: req.user._id }))
    await OwnerClaim.deleteMany({ user: req.user._id })
    await Case.updateMany({ 'replies.by': req.user._id }, { $unset: { 'replies.$[mine].by': 1, 'replies.$[mine].file': 1 } }, { arrayFilters: [{ 'mine.by': req.user._id }] })
    await OwnerWords.updateMany({ by: req.user._id }, { $unset: { by: 1 } })
    // The log keeps what staff did, but no longer whose file it was.
    await Activity.updateMany({ student: req.user._id }, { $unset: { student: 1 } })
    const stays = await Stay.distinct('_id', mine)
    await ReviewVote.deleteMany({ $or: [{ user: req.user._id }, { review: { $in: await StudentReview.distinct('_id', mine) } }] })
    await StudentReview.deleteMany(mine)
    await Answer.deleteMany({ stay: { $in: stays } })
    await Question.updateMany({ user: req.user._id }, { $unset: { user: 1 } })
    await Payment.deleteMany(mine)
    await Stay.deleteMany(mine)
    await Suggestion.updateMany({ user: req.user._id }, { $unset: { user: 1 } })
    await req.user.deleteOne()
    req.session.destroy((err) => (err ? next(err) : res.clearCookie(COOKIE, { path: '/api' }).json({ ok: true })))
  })
  return router
}
