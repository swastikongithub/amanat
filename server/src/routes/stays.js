import express, { Router } from 'express'
import { z } from 'zod'
import { PAID_BY, PROMISES, PROOF_TYPES, ROOM_AREAS, RULES } from '../config/rules.js'
import { addDays, todayInIndia } from '../domain/dates.js'
import { requireUser } from '../middleware/access.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { calendarDate, checkId, optionalText } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { Building } from '../models/Building.js'
import { Evidence } from '../models/Evidence.js'
import { Stay } from '../models/Stay.js'
import { Upload } from '../models/Upload.js'
import { addPart, makeLink } from '../services/files.js'

const paise = z.number().int().min(100).max(100_000_000)
const days = z.number().int().min(0).max(365)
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
  size: z.number().int().positive(),
}).refine((u) => (u.type === 'room_photo') === !!u.area, { path: ['area'] })

export const showFile = (f) => ({ id: f._id, type: f.type, area: f.area, kind: f.mime === 'application/pdf' ? 'pdf' : 'image', uploadedAt: f.uploadedAt })

const showStay = ({ _id, student, building, __v, createdAt, updatedAt, ...stay }, files) => ({
  ...stay,
  id: _id,
  pg: building && { id: building._id, name: building.name, area: building.area },
  files: files.map(showFile),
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

  const checkHome = async ({ building, movedIn }) => {
    if (movedIn && (movedIn < RULES.earliestStay || movedIn > addDays(todayInIndia(now()), RULES.daysAhead))) {
      throw new HttpError(400, 'invalid', { fields: [{ field: 'movedIn', problem: 'range' }] })
    }
    if (building && !await Building.exists({ _id: building, status: { $ne: 'hidden' } })) throw new HttpError(404, 'no_such_pg')
  }

  router.get('/', async (req, res) => {
    const stays = await Stay.find({ student: req.user._id }).sort('-startedAt').populate('building', 'name area').lean()
    const files = await Evidence.find({ student: req.user._id, deletedAt: null }).sort('-uploadedAt').lean()
    res.json({ stays: stays.map((s) => showStay(s, files.filter((f) => f.stay.equals(s._id)))) })
  })

  router.post('/', async (req, res) => {
    const body = create.parse(req.body)
    await checkHome(body)
    const stay = await Stay.create({ ...body, student: req.user._id, startedAt: new Date(now()) })
    res.status(201).json({ id: stay.id })
  })

  router.get('/:stay', async (req, res) => {
    await req.stay.populate('building', 'name area')
    const files = await Evidence.find({ stay: req.stay._id, deletedAt: null }).sort('-uploadedAt').lean()
    res.json({ stay: showStay(req.stay.toObject(), files) })
  })

  router.patch('/:stay', async (req, res) => {
    const body = change.parse(req.body)
    await checkHome(body)
    for (const [key, value] of Object.entries(body)) req.stay.set(key, value ?? undefined)
    if (req.stay.finished && !req.stay.deposit) throw new HttpError(400, 'deposit_missing')
    await req.stay.save()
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

  router.delete('/:stay/files/:file', async (req, res) => {
    await req.file.set('deletedAt', req.file.deletedAt ?? new Date(now())).save()
    res.json({ ok: true })
  })

  router.post('/:stay/files/:file/restore', async (req, res) => {
    await req.file.set('deletedAt', undefined).save()
    res.json({ ok: true })
  })
  return router
}
