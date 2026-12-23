import { Router } from 'express'
import { z } from 'zod'
import { BACKGROUNDS } from '../config/rules.js'
import { requireUser } from '../middleware/access.js'
import { COOKIE } from '../middleware/session.js'
import { Case } from '../models/Case.js'
import { CaseEvent } from '../models/CaseEvent.js'
import { Evidence } from '../models/Evidence.js'
import { Job } from '../models/Job.js'
import { Payment } from '../models/Payment.js'
import { Stay } from '../models/Stay.js'
import { Suggestion } from '../models/Suggestion.js'
import { removeEverything } from '../services/files.js'
import { showFile } from './stays.js'

const colour = z.string().regex(/^#[0-9a-f]{6}$/i)
const settings = z.strictObject({
  background: z.strictObject({ name: z.enum(BACKGROUNDS), colours: z.array(colour).length(3).optional() })
    .refine((b) => b.name !== 'My colours' || b.colours, { path: ['colours'] }),
  reminders: z.strictObject({ rent: z.boolean(), notice: z.boolean(), refund: z.boolean() }),
}).partial()

const showUser = (user) => ({ name: user.name, email: user.email, language: user.language, background: { name: user.background.name, colours: user.background.colours }, reminders: { rent: user.reminders.rent, notice: user.reminders.notice, refund: user.reminders.refund } })

export function meRoutes({ env, files, now }) {
  const router = Router()
  router.get('/', ({ user, staff }, res) => res.json({
    user: user?.consentAt ? showUser(user) : null,
    staff: staff && { name: staff.user.name, role: staff.role },
    devSignIn: env.ALLOW_DEV_SIGNIN,
  }))
  router.use(requireUser)

  router.put('/settings', async (req, res) => {
    await req.user.set(settings.parse(req.body)).save()
    res.json({ ok: true })
  })

  // Everything we have about this person, in one file.
  router.get('/data', async (req, res) => {
    const [stays, proof, payments, cases, suggestions] = await Promise.all([
      Stay.find({ student: req.user._id }).populate('building', 'name area').lean(),
      Evidence.find({ student: req.user._id }).lean(),
      Payment.find({ student: req.user._id }, '-student -evidence -__v -_id').lean(),
      Case.find({ student: req.user._id }, '-student -building -__v').lean(),
      Suggestion.find({ user: req.user._id }, 'name area type landmark howKnown status createdAt -_id').lean(),
    ])
    const { googleId, __v, _id, ...account } = req.user.toObject()
    res.set('Content-Disposition', 'attachment; filename="amanat-my-data.json"').json({
      madeAt: new Date(now()),
      account,
      stays: stays.map(({ student, building, __v: version, _id: id, ...stay }) => ({
        ...stay, pg: building && { name: building.name, area: building.area }, files: proof.filter((f) => f.stay.equals(id)).map(showFile), payments: payments.filter((p) => p.stay.equals(id)), case: cases.find((c) => c.stay.equals(id)),
      })),
      suggestions,
    })
  })

  router.delete('/', async (req, res, next) => {
    z.strictObject({ sure: z.literal(true) }).parse(req.body)
    const mine = { student: req.user._id }
    // Files go first. If that fails half-way, the account is still there and the student can try again.
    await removeEverything(files, await Stay.distinct('_id', mine))
    await CaseEvent.deleteMany({ case: { $in: await Case.distinct('_id', mine) } })
    await Case.deleteMany(mine)
    await Job.deleteMany({ user: req.user._id })
    await Payment.deleteMany(mine)
    await Stay.deleteMany(mine)
    await Suggestion.updateMany({ user: req.user._id }, { $unset: { user: 1 } })
    await req.user.deleteOne()
    req.session.destroy((err) => (err ? next(err) : res.clearCookie(COOKIE, { path: '/api' }).json({ ok: true })))
  })
  return router
}
