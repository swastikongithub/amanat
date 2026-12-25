import express, { Router } from 'express'
import { z } from 'zod'
import { PAID_BY, PROMISES, PROOF_TYPES, ROOM_AREAS, RULES } from '../config/rules.js'
import { isSent } from '../domain/caseState.js'
import { addDays, todayInIndia } from '../domain/dates.js'
import { requireUser } from '../middleware/access.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { calendarDate, checkId, optionalText } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { Building } from '../models/Building.js'
import { Case } from '../models/Case.js'
import { Evidence } from '../models/Evidence.js'
import { OwnerClaim } from '../models/OwnerClaim.js'
import { Payment } from '../models/Payment.js'
import { Stay } from '../models/Stay.js'
import { Upload } from '../models/Upload.js'
import { changeCase, showCase } from '../services/cases.js'
import { addPart, makeLink } from '../services/files.js'
import { removeStays } from '../services/removeStays.js'
import { saveRent } from '../services/rent.js'
import { leavingRoutes } from './leaving.js'
import { ownReviewRoutes } from './reviews.js'

const paise = z.number().int().min(100).max(100_000_000)
const days = z.number().int().min(0).max(365)
const wrongStart = () => new HttpError(400, 'invalid', { fields: [{ field: 'movedIn', problem: 'range' }] })
const home = { building: z.string().regex(/^[0-9a-f]{24}$/), movedIn: calendarDate, room: optionalText(40) }
const create = z.strictObject(home)
const change = z.strictObject({
  ...home,
  deposit: paise,
  rent: paise,
  depositHow: z.enum(PAID_BY),
  refundDays: days.nullable(),
  noticeDays: days.nullable(),
  promised: z.array(z.enum(PROMISES)).max(PROMISES.length),
  noAgreement: z.boolean(),
  step: z.number().int().min(1).max(5),
  finished: z.boolean(),
}).partial()
const newUpload = z.strictObject({
  type: z.enum(PROOF_TYPES),
  area: z.enum(ROOM_AREAS).optional(),
  lastDay: z.literal(true).optional(),
  size: z.number().int().positive(),
}).refine((u) => (u.type === 'room_photo') === !!u.area && (u.area || !u.lastDay), { path: ['area'] })

const part = z.number().int().min(0).max(100_000_000).default(0)
const rentBody = z.strictObject({
  rent: paise,
  electricity: part,
  other: part,
  method: z.enum(PAID_BY),
  paidOn: calendarDate.optional(),
  payee: optionalText(80).transform((v) => v?.toLowerCase()),
  // Banks and people write these with spaces, dashes and small letters.
  transactionId: z.string().transform((v) => v.replace(/[\s-]/g, '').toUpperCase()).pipe(z.string().regex(/^[A-Z0-9]{6,40}$/)).optional(),
  file: z.string().regex(/^[0-9a-f]{24}$/).optional(),
})

const showPayment = (p) => ({
  month: p.month, rent: p.rent, electricity: p.electricity, other: p.other, total: p.rent + p.electricity + p.other,
  method: p.method, paidOn: p.paidOn, payee: p.payee, transactionId: p.transactionId, file: p.evidence,
})

export const showFile = (f) => ({ id: f._id, type: f.type, area: f.area, lastDay: f.lastDay, kind: f.mime === 'application/pdf' ? 'pdf' : 'image', uploadedAt: f.uploadedAt })

const showStay = ({ _id, student, building, __v, createdAt, updatedAt, verification, ownerAsk, ...stay }, { files, payments, found, today, owners }) => ({
  ...stay,
  // Is there a verified owner who can confirm the stay, and what did they say?
  owner: { here: owners.some((b) => b.equals(building?._id)), askedAt: ownerAsk?.at, answer: ownerAsk?.answer },
  verification: { status: verification?.status ?? 'none', reason: verification?.reason },
  id: _id,
  pg: building && { id: building._id, name: building.name, area: building.area },
  files: files.map(showFile),
  payments: payments.map(showPayment),
  case: showCase(found, stay, today),
})

// Every address here belongs to one signed-in student. Someone else's record looks like it does not exist.
export function stayRoutes(deps) {
  const { limits, now } = deps
  const router = Router()
  router.use(requireUser)

  const load = (name, find) => {
    router.param(name, checkId)
    router.param(name, async (req, res, next, id) => {
      req[name] = await find(req, id)
      next(req[name] ? undefined : notFound())
    })
  }
  load('stay', (req, id) => Stay.findOne({ _id: id, student: req.user._id }))
  load('file', (req, id) => Evidence.findOne({ _id: id, stay: req.stay._id }))
  load('upload', (req, id) => Upload.findOne({ _id: id, stay: req.stay._id }))

  const checkHome = async ({ building, movedIn }, user) => {
    if (movedIn && (movedIn < RULES.earliestStay || movedIn > addDays(todayInIndia(now()), RULES.daysAhead))) {
      throw wrongStart()
    }
    if (building && !await Building.exists({ _id: building, status: { $ne: 'hidden' } })) throw new HttpError(404, 'no_such_pg')
    // Whoever runs a PG, or says so, cannot also be its tenant here. Otherwise they could fill their own record.
    if (building && await OwnerClaim.exists({ user, building, status: { $in: ['new', 'called', 'verified'] } })) throw new HttpError(409, 'you_run_it')
  }

  // Which of these PGs have a verified owner, other than the student?
  const ownedBy = (stays, student) => OwnerClaim.distinct('building', { building: { $in: stays.map((s) => s.building?._id) }, status: 'verified', user: { $ne: student } })
  const loadStay = async ({ _id }) => {
    const [stay, files, payments, found] = await Promise.all([
      Stay.findById(_id).populate('building', 'name area').lean(),
      Evidence.find({ stay: _id, deletedAt: null }).sort('-uploadedAt').lean(),
      Payment.find({ stay: _id }).sort('-month').lean(),
      Case.findOne({ stay: _id }).lean(),
    ])
    return showStay(stay, { files, payments, found, today: todayInIndia(now()), owners: await ownedBy([stay], stay.student) })
  }

  router.get('/', async (req, res) => {
    const stays = await Stay.find({ student: req.user._id }).sort('-startedAt').populate('building', 'name area').lean()
    const mine = { student: req.user._id }
    const [files, payments, cases] = await Promise.all([
      Evidence.find({ ...mine, deletedAt: null }).sort('-uploadedAt').lean(),
      Payment.find(mine).sort('-month').lean(),
      Case.find(mine).lean(),
    ])
    const owners = await ownedBy(stays, req.user._id)
    const of = (list, stay) => list.filter((x) => x.stay.equals(stay._id))
    res.json({ stays: stays.map((s) => showStay(s, { files: of(files, s), payments: of(payments, s), found: of(cases, s)[0], today: todayInIndia(now()), owners })) })
  })

  router.post('/', async (req, res) => {
    const body = create.parse(req.body)
    await checkHome(body, req.user._id)
    const stay = await Stay.create({ ...body, student: req.user._id, startedAt: new Date(now()) })
    res.status(201).json({ id: stay.id })
  })

  router.get('/:stay', async (req, res) => {
    res.json({ stay: await loadStay(req.stay) })
  })

  router.patch('/:stay', async (req, res) => {
    const body = change.parse(req.body)
    // A checker or an owner said yes to this PG and this date. The PG of a review cannot change either.
    const { status } = req.stay.verification
    const moves = body.building && !req.stay.building.equals(body.building), dates = body.movedIn && body.movedIn !== req.stay.movedIn
    if ((moves && status !== 'none') || (dates && ['asked', 'proven'].includes(status)) || ((moves || dates) && req.stay.ownerAsk?.at)) throw new HttpError(409, 'locked')
    await checkHome(body, req.user._id)
    // Nobody gives notice or leaves before they moved in.
    const left = dates && await Case.findOne({ stay: req.stay._id }, 'noticeOn movedOutOn').lean()
    if (left && [left.noticeOn, left.movedOutOn].some((day) => day < body.movedIn)) throw wrongStart()
    for (const [key, value] of Object.entries(body)) req.stay.set(key, value ?? undefined)
    if (req.stay.finished && !req.stay.deposit) throw new HttpError(400, 'deposit_missing')
    // The due date and the amount owed may follow from what changed here. A case that was sent is locked.
    if (await Case.exists({ stay: req.stay._id })) await changeCase({ stay: req.stay, who: req.user._id, action: 'stay_changed', now }, () => {})
    await req.stay.save()
    res.json({ ok: true })
  })

  // The whole record, for good: a wrong PG, or a record that is not needed any more.
  router.delete('/:stay', async (req, res) => {
    z.strictObject({ sure: z.literal(true) }).parse(req.body)
    await mustBeOpen(req)
    await removeStays(deps.files, [req.stay._id])
    res.json({ ok: true })
  })

  router.param('month', (req, res, next, month) => next(/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? undefined : notFound()))

  router.put('/:stay/rent/:month', async (req, res) => {
    const body = rentBody.parse(req.body)
    const { month } = req.params
    const today = todayInIndia(now())
    const wrong = month < req.stay.movedIn.slice(0, 7) || month > today.slice(0, 7) ? 'month' : body.paidOn > today ? 'paidOn' : null
    if (wrong) throw new HttpError(400, 'invalid', { fields: [{ field: wrong, problem: 'range' }] })
    if (req.stay.verification.status === 'proven') await mustBeOpen(req)
    await saveRent(req.stay, month, body)
    res.json({ ok: true })
  })

  router.delete('/:stay/rent/:month', async (req, res) => {
    await mustBeOpen(req)
    const { deletedCount } = await Payment.deleteOne({ stay: req.stay._id, month: req.params.month })
    if (!deletedCount) throw notFound()
    res.json({ ok: true })
  })

  router.post('/:stay/uploads', limiter({ ...limits.uploads, keyGenerator: (req) => req.user.id }), async (req, res) => {
    const body = newUpload.parse(req.body)
    if (body.size > RULES.fileBytes) throw new HttpError(413, 'too_large')
    const upload = await Upload.create({ ...body, stay: req.stay._id, startedAt: new Date(now()) })
    res.status(201).json({ id: upload.id, at: 0 })
  })

  router.get('/:stay/uploads/:upload', (req, res) => res.json({ at: req.upload.received }))

  router.put('/:stay/uploads/:upload', express.raw({ type: 'application/octet-stream', limit: RULES.partBytes }), async (req, res) => {
    const at = z.coerce.number().int().min(0).parse(req.query.at)
    const { evidence, ...more } = await addPart(deps, req.upload, at, Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0), req.user._id)
    res.json(evidence ? { file: showFile(evidence) } : more)
  })

  router.get('/:stay/files/:file/link', (req, res) => {
    if (req.file.deletedAt) throw notFound()
    res.json({ url: makeLink(deps, req.file.id, req.user.id) })
  })

  // A checker may be reading these right now.
  const mustBeOpen = async (req) => { if (isSent((await Case.findOne({ stay: req.stay._id }, 'state').lean())?.state)) throw new HttpError(409, 'locked') }

  router.delete('/:stay/files/:file', async (req, res) => {
    await mustBeOpen(req)
    await req.file.set('deletedAt', req.file.deletedAt ?? new Date(now())).save()
    res.json({ ok: true })
  })

  router.post('/:stay/files/:file/restore', async (req, res) => {
    await req.file.set('deletedAt', undefined).save()
    res.json({ ok: true })
  })
  leavingRoutes(router, deps, loadStay)
  ownReviewRoutes(router, deps)
  return router
}
