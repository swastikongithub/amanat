import { Router } from 'express'
import { z } from 'zod'
import { showsReview } from '../domain/studentReviews.js'
import { requireUser } from '../middleware/access.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { checkId, text } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { Building } from '../models/Building.js'
import { Case } from '../models/Case.js'
import { Answer, Question } from '../models/Question.js'
import { Stay } from '../models/Stay.js'
import { ReviewVote, StudentReview } from '../models/StudentReview.js'
import { removeReviews } from '../services/publicInfo.js'

const words = z.strictObject({ scores: z.array(z.number().int().min(1).max(5)).length(5), text: z.string().trim().min(20).max(600), when: z.enum(['after', 'now']) })

// While ratings and reviews are switched off, these addresses do not exist.
export const whenPublic = (env) => (req, res, next) => next(env.PUBLIC_RATINGS ? undefined : notFound())

const byUser = (rule) => limiter({ ...rule, keyGenerator: (req) => req.user.id })

// The student writes, changes, hides or takes down their own review. Joins the student's own router.
export function ownReviewRoutes(router, { env, now }) {
  router.use('/:stay/review', whenPublic(env))
  const at = () => new Date(now())
  const mine = async (req, filter = { deletedAt: null }) => {
    const review = await StudentReview.findOne({ stay: req.stay._id, ...filter })
    if (!review) throw notFound()
    if (review.status === 'removed') throw new HttpError(409, 'locked')
    return review
  }
  const askForProof = async (stay) => {
    if (stay.verification.status !== 'proven') await stay.set('verification', { status: 'asked', askedAt: at() }).save()
  }

  router.post('/:stay/review', async (req, res) => {
    const body = words.parse(req.body)
    await removeReviews({ stay: req.stay._id, deletedAt: { $ne: null } })
    await StudentReview.create({ ...body, stay: req.stay._id, student: req.user._id, building: req.stay.building, sentAt: at() })
      .catch((err) => { throw err.code === 11000 ? new HttpError(409, 'one_per_stay') : err })
    await askForProof(req.stay)
    res.status(201).json({ ok: true })
  })
  // An edit is checked again, and nobody reads it before that.
  router.put('/:stay/review', async (req, res) => {
    const body = words.parse(req.body)
    await (await mine(req)).set({ ...body, status: 'waiting', reason: undefined, sentAt: at() }).save()
    await askForProof(req.stay)
    res.json({ ok: true })
  })
  router.put('/:stay/review/when', async (req, res) => {
    const { when } = z.strictObject({ when: words.shape.when }).parse(req.body)
    await (await mine(req)).set({ when }).save()
    res.json({ ok: true })
  })
  router.delete('/:stay/review', async (req, res) => {
    const review = await (await mine(req)).set('deletedAt', at()).save()
    // Nobody looks at the proof any more, unless a case that was sent waits for it. What was decided already stays.
    if (review.status === 'waiting' && !await Case.exists({ stay: req.stay._id, submittedAt: { $ne: null } })) {
      await Stay.updateOne({ _id: req.stay._id, 'verification.status': 'asked' }, { verification: { status: 'none' } })
    }
    res.json({ ok: true })
  })
  router.post('/:stay/review/restore', async (req, res) => {
    const review = await (await mine(req, {})).set('deletedAt', undefined).save()
    // Deleting the review, or taking back a case, ends the check of the stay. A review that waits needs it again.
    if (review.status === 'waiting' && req.stay.verification.status === 'none') await askForProof(req.stay)
    res.json({ ok: true })
  })
}

// What readers do: vote, report, ask and answer.
export function reviewRoutes({ env, limits, now }) {
  const router = Router()
  // On each address, not on the router: this router sits beside all the others.
  const on = whenPublic(env)
  router.param('id', checkId)

  // A review that is not public looks like one that never existed.
  const open = async (id) => {
    const review = await StudentReview.findById(id)
    const doc = review && await Case.findOne({ stay: review.stay }, 'movedOutOn').lean()
    if (!review || !showsReview(review, doc ?? {})) throw notFound()
    return review
  }

  router.post('/reviews/:id/vote', on, requireUser, async (req, res) => {
    const review = await open(req.params.id)
    if (review.student.equals(req.user._id)) throw new HttpError(403, 'own_review')
    const mine = { review: review._id, user: req.user._id }
    const { deletedCount } = await ReviewVote.deleteOne(mine)
    if (!deletedCount) await ReviewVote.updateOne(mine, {}, { upsert: true })
    res.json({ voted: !deletedCount, helpful: await ReviewVote.countDocuments({ review: review._id }) })
  })

  router.post('/reviews/:id/report', on, limiter(limits.reports), async (req, res) => {
    const body = z.strictObject({ reason: text(300) }).parse(req.body)
    const review = await open(req.params.id)
    await StudentReview.updateOne({ _id: review._id }, { $push: { reports: { $each: [{ reason: body.reason, at: new Date(now()) }], $slice: -20 } } })
    res.json({ ok: true })
  })

  router.post('/pgs/:id/questions', on, requireUser, byUser(limits.questions), async (req, res) => {
    const body = z.strictObject({ text: z.string().trim().min(5).max(300) }).parse(req.body)
    if (!await Building.exists({ _id: req.params.id, status: { $ne: 'hidden' } })) throw notFound()
    await Question.create({ building: req.params.id, user: req.user._id, text: body.text })
    res.status(201).json({ ok: true })
  })

  router.post('/questions/:id/answers', on, requireUser, byUser(limits.questions), async (req, res) => {
    const question = await Question.findById(req.params.id)
    if (!question) throw notFound()
    const body = z.strictObject({ text: z.string().trim().min(2).max(600) }).parse(req.body)
    const stay = await Stay.findOne({ student: req.user._id, building: question.building, 'verification.status': 'proven' })
    if (!stay) throw new HttpError(403, 'proven_stay_only')
    await Answer.deleteOne({ question: question._id, stay: stay._id, status: 'refused' })
    await Answer.create({ question: question._id, stay: stay._id, text: body.text }).catch((err) => { throw err.code === 11000 ? new HttpError(409, 'answered') : err })
    res.status(201).json({ ok: true })
  })

  // My reviews, and the questions that this student can answer.
  router.get('/me/reviews', on, requireUser, async (req, res) => {
    const [reviews, stays] = await Promise.all([
      StudentReview.find({ student: req.user._id, deletedAt: null }).populate('building', 'name').lean(),
      Stay.find({ student: req.user._id, 'verification.status': 'proven' }, 'building').lean(),
    ])
    const [cases, answered] = await Promise.all([Case.find({ student: req.user._id }, 'stay movedOutOn').lean(), Answer.find({ stay: { $in: stays.map((s) => s._id) } }).lean()])
    const questions = await Question.find({ building: { $in: stays.map((s) => s.building) }, user: { $ne: req.user._id }, _id: { $nin: answered.filter((a) => a.status === 'passed').map((a) => a.question) } }).sort('-createdAt').limit(20).populate('building', 'name').lean()
    res.json({
      reviews: reviews.map((r) => ({
        stay: r.stay, pg: { id: r.building._id, name: r.building.name }, scores: r.scores, text: r.text, when: r.when, status: r.status,
        ...((c) => ({ left: !!c.movedOutOn, live: showsReview(r, c) }))(cases.find((c) => c.stay.equals(r.stay)) ?? {}), reason: r.removal?.reason ?? r.reason,
      })),
      questions: questions.map((q) => {
        const a = answered.find((x) => x.question.equals(q._id))
        return { id: q._id, text: q.text, pg: q.building.name, at: q.createdAt, mine: a && { text: a.text, status: a.status, reason: a.reason } }
      }),
    })
  })
  return router
}
