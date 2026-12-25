import { z } from 'zod'
import { ROOM_AREAS } from '../config/rules.js'
import { todayInIndia } from '../domain/dates.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { calendarDate, checkId, optionalText, text } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { Building } from '../models/Building.js'
import { Case, LANGUAGES, MESSAGE_TYPES } from '../models/Case.js'
import { Evidence } from '../models/Evidence.js'
import { caseFile } from '../services/caseFile.js'
import { changeCase, showCase } from '../services/cases.js'
import { sendCase, takeBackCase } from '../services/checking.js'
import { askOwner } from '../services/owners.js'
import { messageFor } from '../services/messages.js'

const paise = z.number().int().min(100).max(100_000_000)
const language = z.enum(LANGUAGES)
const cuts = z.array(z.strictObject({ reason: text(120), amount: paise, response: z.enum(['accepted', 'refused']).optional() })).max(20)
const onDay = z.strictObject({ on: calendarDate })
const PARTS = ['timeline', 'rent', 'photos']

const wrongDate = () => new HttpError(400, 'invalid', { fields: [{ field: 'on', problem: 'range' }] })

// Leaving, refunds, messages and the case file. These join the student's own router, behind the same guard.
export function leavingRoutes(router, deps, loadStay) {
  const { env, limits, now, files } = deps
  const today = () => todayInIndia(now())
  const change = (req, action, work) => changeCase({ stay: req.stay, who: req.user._id, action, now }, work)
  const ok = (res) => res.json({ ok: true })
  const movedOut = (doc) => { if (!doc.movedOutOn) throw new HttpError(409, 'not_moved_out') }

  router.put('/:stay/leave-on', async (req, res) => {
    const { on } = onDay.parse(req.body)
    if (on < req.stay.movedIn) throw wrongDate()
    await change(req, 'leave_on', (doc) => { doc.leaveOn = on })
    ok(res)
  })

  router.put('/:stay/notice', async (req, res) => {
    const { on } = onDay.parse(req.body)
    if (on < req.stay.movedIn || on > today()) throw wrongDate()
    await change(req, 'notice', (doc) => { doc.noticeOn = on })
    ok(res)
  })
  router.delete('/:stay/notice', async (req, res) => {
    await change(req, 'notice_undone', (doc) => { doc.noticeOn = undefined })
    ok(res)
  })

  router.put('/:stay/moved-out', async (req, res) => {
    const body = onDay.extend({ cuts: cuts.optional() }).parse(req.body)
    if (body.on < req.stay.movedIn || body.on > today()) throw wrongDate()
    if (!req.stay.deposit) throw new HttpError(409, 'deposit_missing')
    await change(req, 'moved_out', (doc) => { doc.movedOutOn = body.on; if (body.cuts) doc.cuts = body.cuts })
    ok(res)
  })
  router.delete('/:stay/moved-out', async (req, res) => {
    await change(req, 'moved_out_undone', (doc) => { doc.movedOutOn = undefined; doc.refunds = [] })
    ok(res)
  })

  router.put('/:stay/cuts', async (req, res) => {
    const body = z.strictObject({ cuts }).parse(req.body)
    await change(req, 'cuts', (doc) => { movedOut(doc); doc.cuts = body.cuts })
    ok(res)
  })

  router.param('area', (req, res, next, area) => next(ROOM_AREAS.includes(area) ? undefined : notFound()))
  router.put('/:stay/checks/:area', async (req, res) => {
    const body = z.strictObject({ changed: z.boolean(), note: optionalText(500) }).parse(req.body)
    await change(req, 'check', (doc) => {
      const old = doc.checks.find((c) => c.area === req.params.area)
      if (old) Object.assign(old, { changed: body.changed, note: body.note })
      else doc.checks.push({ area: req.params.area, ...body })
    })
    ok(res)
  })

  router.param('refund', checkId)
  router.post('/:stay/refunds', async (req, res) => {
    // The page makes the ID once for each opened form. If the answer was lost, the same refund comes again and counts once.
    const { id, ...body } = onDay.extend({ amount: paise, id: z.string().regex(/^[0-9a-f]{24}$/).optional() }).parse(req.body)
    await change(req, 'refund', (doc) => {
      movedOut(doc)
      const saved = id && doc.refunds.id(id)
      if (saved && (saved.amount !== body.amount || saved.on !== body.on)) throw new HttpError(409, 'changed')
      if (saved) return false
      if (body.on < req.stay.movedIn || body.on > today()) throw wrongDate()
      if (doc.refunds.reduce((sum, r) => sum + r.amount, body.amount) > req.stay.deposit) throw new HttpError(400, 'invalid', { fields: [{ field: 'amount', problem: 'range' }] })
      doc.refunds.push({ ...body, ...(id && { _id: id }) })
    })
    ok(res)
  })
  router.delete('/:stay/refunds/:refund', async (req, res) => {
    await change(req, 'refund_undone', (doc) => {
      const found = doc.refunds.id(req.params.refund)
      if (!found) throw notFound()
      found.deleteOne()
    })
    ok(res)
  })

  // The student sends the case for the record, or takes it back until it counts.
  router.post('/:stay/case', async (req, res) => {
    z.strictObject({ true: z.literal(true) }).parse(req.body)
    await sendCase({ env, user: req.user, stay: req.stay, now })
    ok(res)
  })
  router.delete('/:stay/case', async (req, res) => {
    await takeBackCase({ stay: req.stay, now })
    ok(res)
  })
  // After a checker said that the proof was not enough, and the student added more.
  router.post('/:stay/ask-again', async (req, res) => {
    if (req.stay.verification.status !== 'refused') throw new HttpError(409, 'wrong_state')
    await req.stay.set('verification', { status: 'asked', askedAt: new Date(now()) }).save()
    ok(res)
  })

  // A verified owner can confirm the stay. The student asks first, and knows what the owner will see.
  router.post('/:stay/ask-owner', async (req, res) => {
    await askOwner({ stay: req.stay, now })
    ok(res)
  })
  // The student says yes or no to each file that a checker would like the owner to see.
  router.put('/:stay/shared/:file', async (req, res) => {
    const { agreed } = z.strictObject({ agreed: z.boolean() }).parse(req.body)
    const done = await Case.updateOne({ stay: req.stay._id, 'shared.file': req.file._id }, { $set: { 'shared.$.agreed': agreed } })
    if (!done.matchedCount) throw notFound()
    ok(res)
  })

  router.param('message', (req, res, next, type) => next(MESSAGE_TYPES.includes(type) ? undefined : notFound()))
  const facts = async (req) => {
    const [doc, pg] = await Promise.all([Case.findOne({ stay: req.stay._id }).lean(), Building.findById(req.stay.building, 'name').lean()])
    return { stay: req.stay, pgName: pg.name, c: showCase(doc, req.stay, today()), today: today() }
  }
  router.get('/:stay/messages/:message', async (req, res) => {
    const q = z.strictObject({ language: language.default('en') }).parse(req.query)
    res.json(await messageFor({ type: req.params.message, language: q.language, ...await facts(req) }))
  })
  router.post('/:stay/messages/:message/sent', async (req, res) => {
    const body = z.strictObject({ language, own: z.boolean() }).parse(req.body)
    const type = req.params.message
    const known = await facts(req)
    const message = await messageFor({ type, language: body.language, ...known })
    if (!body.own && message.status !== 'approved') throw new HttpError(409, 'awaiting_review')
    const line = body.own ? { own: true } : { language: body.language, version: message.version, text: message.text }
    await change(req, `sent_${type}`, (doc) => { doc.sent.push({ type, on: known.today, ...line }); if (type === 'notice') doc.noticeOn ??= known.today })
    ok(res)
  })

  router.get('/:stay/case-file', limiter({ ...limits.pdfs, keyGenerator: (req) => req.user.id }), async (req, res) => {
    const { include } = z.strictObject({ include: z.string().optional().transform((v) => (v === undefined ? PARTS : v.split(','))).pipe(z.array(z.enum(['', ...PARTS]))) }).parse(req.query)
    if (!req.stay.deposit) throw new HttpError(409, 'deposit_missing')
    const [stay, evidence] = await Promise.all([loadStay(req.stay), Evidence.find({ stay: req.stay._id, deletedAt: null }).sort('-uploadedAt').lean()])
    const pdf = await caseFile({ files, student: req.user, stay, evidence, today: today(), include })
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="amanat-case-file.pdf"', 'Cache-Control': 'private, no-store' }).end(pdf)
  })
}
