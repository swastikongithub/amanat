import { Router } from 'express'
import { z } from 'zod'
import { resultOf } from '../domain/caseState.js'
import { DECISIONS } from '../domain/decisions.js'
import { todayInIndia } from '../domain/dates.js'
import { requireStaff } from '../middleware/access.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { checkId, optionalText, text } from '../middleware/fields.js'
import { logActivity } from '../models/Activity.js'
import { Declaration } from '../models/Declaration.js'
import { Evidence } from '../models/Evidence.js'
import { OwnerFile } from '../models/OwnerFile.js'
import { OwnerWords } from '../models/OwnerWords.js'
import { Payment } from '../models/Payment.js'
import { Answer } from '../models/Question.js'
import { Stay } from '../models/Stay.js'
import { StudentReview } from '../models/StudentReview.js'
import { caseWithStay, decideAnswer, decideCase, decideReport, decideReview, decideStay, decideWords, declare, findings, flagsFor, knownPayees, mustBeFree, tellOwner } from '../services/checking.js'
import { checkLink, makeLink } from '../services/files.js'
import { hasOwner, shareable } from '../services/owners.js'
import { queue } from '../services/queue.js'
import { createReading } from '../services/reading.js'
import { showFile } from './stays.js'

const reason = z.string().trim().min(10).max(1000)
const month = z.string().regex(/^\d{4}-\d{2}$/)
const id = z.string().regex(/^[0-9a-f]{24}$/)
const stayBody = z.discriminatedUnion('decision', [
  z.strictObject({ decision: z.literal('refused'), reason }),
  z.strictObject({
    decision: z.literal('proven'), papers: z.array(id).max(20), months: z.array(month).max(60), receipts: z.array(month).max(60),
    payees: z.array(z.strictObject({ name: text(80), onDocument: z.boolean().default(false), reason: optionalText(300) })).max(10), reason: z.string().trim().max(1000),
  }),
])

// For checkers and admins. Nothing about a stay or a case opens before the checker says that they have no link to the PG.
export function checkRoutes(deps) {
  const { now } = deps
  const reading = createReading(deps)
  const router = Router()
  router.use(requireStaff('reviewer', 'admin'))
  for (const name of ['stay', 'case', 'file']) router.param(name, checkId)
  const today = () => todayInIndia(now())

  router.get('/', async (req, res) => {
    const links = await Declaration.distinct('building', { reviewer: req.staff.user._id, free: false })
    res.json({ items: await queue({ role: req.staff.role, reviews: deps.env?.PUBLIC_RATINGS, without: links, today: today() }) })
  })

  const stayOf = async (stayId) => {
    const stay = await Stay.findById(stayId).populate([{ path: 'building', select: 'name payees' }, { path: 'student', select: 'name' }])
    if (!stay || stay.verification.status === 'none') throw notFound()
    return stay
  }
  const openStay = async (req) => {
    const stay = await stayOf(req.params.stay)
    await mustBeFree({ staff: req.staff, building: stay.building })
    return stay
  }
  const openCase = async (req) => {
    const doc = await caseWithStay(req.params.case)
    await mustBeFree({ staff: req.staff, building: doc.building })
    return doc
  }
  const say = (find) => async (req, res) => {
    const { free } = z.strictObject({ free: z.boolean() }).parse(req.body)
    const { building } = await find(req)
    await declare({ staff: req.staff, building: building._id, free, now })
    res.json({ ok: true })
  }
  router.post('/stays/:stay/declare', say((req) => stayOf(req.params.stay)))
  router.post('/cases/:case/declare', say((req) => caseWithStay(req.params.case)))

  // Every file that staff open is written down, and the student can read that list.
  const link = async (req, res, stay, why) => {
    const file = await Evidence.findOne({ _id: req.params.file, stay: stay._id, deletedAt: null })
    if (!file) throw notFound()
    await logActivity({ staff: req.staff, at: now() }, { action: 'opened_file', about: stay.building.name ?? why, detail: file.type, reason: why, student: stay.student._id ?? stay.student })
    res.json({ url: makeLink(deps, file.id, `staff:${req.staff.user.id}`) })
  }

  // What a computer reads on a photo, beside what the student typed. Only for someone who has just opened that photo:
  // they see both together, and the student sees that it was opened.
  const readFile = async (req, res, stay, pg) => {
    const file = await Evidence.findOne({ _id: req.params.file, stay: stay._id, deletedAt: null }).lean()
    const facts = file && checkLink(deps, req.params.file, `staff:${req.staff.user.id}`, req.query) && (await reading.factsFor(stay, pg))(file)
    if (!facts) throw notFound()
    res.json(await reading.read(file, facts))
  }

  router.get('/stays/:stay', async (req, res) => {
    const stay = await openStay(req)
    const [files, payments] = await Promise.all([Evidence.find({ stay: stay._id, deletedAt: null, type: { $ne: 'room_photo' } }).sort('uploadedAt').lean(), Payment.find({ stay: stay._id }).sort('month').lean()])
    const names = [...new Set(payments.map((p) => p.payee).filter(Boolean))]
    const [known, factsOf] = await Promise.all([knownPayees(stay.building, names), reading.factsFor(stay, stay.building.name)])
    res.json({
      pg: stay.building.name, student: stay.student?.name, movedIn: stay.movedIn, deposit: stay.deposit, status: stay.verification.status, files: files.map((f) => ({ ...showFile(f), facts: factsOf(f) })),
      payments: payments.map((p) => ({ month: p.month, total: p.rent + p.electricity + p.other, method: p.method, paidOn: p.paidOn, payee: p.payee, transactionId: p.transactionId, file: p.evidence })),
      payees: names.map((name) => ({ name, knownBy: known.get(name) })), flags: await flagsFor(stay, null, today()), ownerSaid: stay.ownerAsk?.answer,
    })
  })
  router.put('/stays/:stay', async (req, res) => {
    const stay = await openStay(req)
    await decideStay({ stay, staff: req.staff, body: stayBody.parse(req.body), now })
    res.json({ ok: true })
  })
  router.get('/stays/:stay/files/:file/link', async (req, res) => link(req, res, await openStay(req), 'stay'))
  router.get('/stays/:stay/files/:file/reading', async (req, res) => { const stay = await openStay(req); return readFile(req, res, stay, stay.building.name) })

  // Reviews: does the proof fit, and does the text name or threaten anyone? Whether it is kind does not matter.
  router.param('review', checkId)
  const reviewOf = async (reviewId) => {
    const review = await StudentReview.findOne({ _id: reviewId, deletedAt: null }).populate([{ path: 'building', select: 'name' }, { path: 'stay', select: 'movedIn verification' }])
    if (!review) throw notFound()
    return review
  }
  const openReview = async (req) => {
    const review = await reviewOf(req.params.review)
    await mustBeFree({ staff: req.staff, building: review.building })
    return review
  }
  router.post('/reviews/:review/declare', say((req) => reviewOf(req.params.review)))
  router.get('/reviews/:review', async (req, res) => {
    const r = await openReview(req)
    res.json({ pg: r.building.name, scores: r.scores, text: r.text, when: r.when, status: r.status, stay: r.stay._id, proven: r.stay.verification.status === 'proven', movedIn: r.stay.movedIn, reports: r.reports.map(({ reason: why, at }) => ({ reason: why, at })) })
  })
  router.post('/reviews/:review/decide', async (req, res) => {
    const review = await openReview(req)
    await decideReview({ review, staff: req.staff, ...z.strictObject({ decision: z.enum(['passed', 'refused']), reason }).parse(req.body), now })
    res.json({ ok: true })
  })
  router.post('/reviews/:review/report', async (req, res) => {
    const review = await openReview(req)
    await decideReport({ review, staff: req.staff, ...z.strictObject({ decision: z.enum(['keep', 'remove']), reason }).parse(req.body), now })
    res.json({ ok: true })
  })

  router.get('/cases/:case', async (req, res) => {
    const doc = await openCase(req)
    const { stay } = doc
    const files = await Evidence.find({ stay: stay._id, deletedAt: null }).sort('uploadedAt').lean()
    const factsOf = await reading.factsFor(stay, doc.building.name)
    const result = resultOf({ deposit: stay.deposit, cuts: doc.cuts, refunds: doc.refunds, dueOn: doc.dueOn, today: today() })
    res.json({
      pg: doc.building.name, phone: req.staff.role === 'admin' ? doc.building.phone : undefined, state: doc.state, stay: stay._id, proven: stay.verification.status === 'proven',
      movedIn: stay.movedIn, movedOutOn: doc.movedOutOn, dueOn: doc.dueOn, refundDays: stay.refundDays, deposit: stay.deposit, owed: result.owed, returned: result.returned, onTime: result.onTime, result: result.state,
      cuts: doc.cuts, checks: doc.checks, refunds: doc.refunds.map(({ amount, on }) => ({ amount, on })), sent: doc.sent,
      replies: doc.replies.map(({ kind, amount, on, text: words, file, at, appeal }) => ({ kind, amount, on, text: words, file, at, appeal })), appealing: !!doc.appealAt,
      shared: doc.shared.map(({ file, agreed }) => ({ file, agreed })), claimed: await hasOwner(doc.building._id),
      notices: doc.notices.map(({ how, reached, note, on }) => ({ how, reached, note, on })), replyBy: doc.replyBy, ownerUnreached: doc.ownerUnreached,
      myVote: doc.votes.find((v) => v.reviewer.equals(req.staff.user._id))?.decision, files: files.map((f) => ({ ...showFile(f), facts: factsOf(f) })), findings: await findings(doc, today()),
    })
  })
  router.get('/cases/:case/files/:file/link', async (req, res) => { const doc = await openCase(req); return link(req, res, Object.assign(doc.stay, { building: doc.building }), 'case') })
  router.get('/cases/:case/files/:file/reading', async (req, res) => { const doc = await openCase(req); return readFile(req, res, doc.stay, doc.building.name) })

  router.post('/cases/:case/notify', requireStaff('admin'), async (req, res) => {
    const body = z.strictObject({ how: z.enum(['phone', 'other']), reached: z.boolean(), note: text(500), id: id.optional() }).parse(req.body)
    await tellOwner({ doc: await openCase(req), staff: req.staff, body, now })
    res.json({ ok: true })
  })
  // Which files should the owner see? The student decides that, file by file.
  router.post('/cases/:case/share', async (req, res) => {
    const doc = await openCase(req)
    const { files } = z.strictObject({ files: z.array(id).max(10) }).parse(req.body)
    const list = (await shareable(doc.stay._id)).filter((f) => files.includes(String(f._id)) && !doc.shared.some((s) => s.file.equals(f._id)))
    if (!list.length) throw new HttpError(400, 'invalid')
    doc.shared.push(...list.map((f) => ({ file: f._id, type: f.type })))
    await doc.save()
    await logActivity({ staff: req.staff, at: now() }, { action: 'asked_to_share', about: doc.building.name, detail: String(list.length) })
    res.json({ ok: true })
  })
  router.get('/cases/:case/owner-files/:file/link', async (req, res) => {
    const doc = await openCase(req)
    const file = await OwnerFile.findOne({ _id: req.params.file, case: doc._id })
    if (!file) throw notFound()
    res.json({ url: makeLink(deps, file.id, `staff:${req.staff.user.id}`) })
  })

  // Words of an owner that everyone will read. They may say anything about the PG, but may not name a student.
  router.param('words', checkId)
  const wordsOf = async (req) => {
    const words = await OwnerWords.findById(req.params.words).populate([{ path: 'building', select: 'name' }, { path: 'review', select: 'text' }])
    if (!words) throw notFound()
    return words
  }
  const openWords = async (req) => {
    const words = await wordsOf(req)
    await mustBeFree({ staff: req.staff, building: words.building })
    return words
  }
  router.post('/words/:words/declare', say(wordsOf))
  router.get('/words/:words', async (req, res) => {
    const w = await openWords(req)
    res.json({ pg: w.building.name, text: w.text, review: w.review?.text, status: w.status })
  })
  router.post('/words/:words/decide', async (req, res) => {
    const words = await openWords(req)
    const body = z.strictObject({ decision: z.enum(['passed', 'refused']), reason }).parse(req.body)
    await decideWords({ words, staff: req.staff, ...body, now })
    res.json({ ok: true })
  })

  // Answers of students. The same rule: anything about the PG, nobody by name.
  router.param('answer', checkId)
  const answerOf = async (req) => {
    const answer = await Answer.findById(req.params.answer).populate({ path: 'question', select: 'text building', populate: { path: 'building', select: 'name' } })
    if (!answer?.question) throw notFound()
    return answer
  }
  const openAnswer = async (req) => {
    const answer = await answerOf(req)
    await mustBeFree({ staff: req.staff, building: answer.question.building })
    return answer
  }
  router.post('/answers/:answer/declare', say(async (req) => (await answerOf(req)).question))
  router.get('/answers/:answer', async (req, res) => {
    const a = await openAnswer(req)
    res.json({ pg: a.question.building.name, text: a.text, question: a.question.text, status: a.status })
  })
  router.post('/answers/:answer/decide', async (req, res) => {
    const answer = await openAnswer(req)
    const body = z.strictObject({ decision: z.enum(['passed', 'refused']), reason }).parse(req.body)
    await decideAnswer({ answer, staff: req.staff, ...body, now })
    res.json({ ok: true })
  })

  router.post('/cases/:case/decide', async (req, res) => {
    const doc = await openCase(req)
    const body = z.strictObject({ decision: z.enum(DECISIONS), reason }).parse(req.body)
    res.json(await decideCase({ doc, staff: req.staff, ...body, now }))
  })
  return router
}
