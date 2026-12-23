import express, { Router } from 'express'
import { z } from 'zod'
import { AREAS, PG_STATUSES, PG_TYPES, RULES } from '../config/rules.js'
import { todayInIndia } from '../domain/dates.js'
import { compareWithList } from '../domain/duplicates.js'
import { source } from '../domain/pgCsv.js'
import { requireStaff } from '../middleware/access.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { calendarDate, checkId, optionalText, text } from '../middleware/fields.js'
import { logActivity } from '../models/Activity.js'
import { Building, FACTS } from '../models/Building.js'
import { findOrAddOperator } from '../models/Operator.js'
import { Suggestion } from '../models/Suggestion.js'
import { importPgs } from '../services/importPgs.js'
import { together } from '../services/together.js'

const paise = z.number().int().positive().max(100_000_000).optional()
const notGoogle = z.string().trim().min(1).refine((v) => { try { return source(v) } catch { return false } }, 'google')
const status = z.enum(PG_STATUSES)
// Every detail is sent each time. One that is left out is cleared.
const details = z.strictObject({
  name: text(120),
  operator: optionalText(120),
  area: z.enum(AREAS),
  address: optionalText(300),
  type: z.enum(PG_TYPES),
  rent: paise,
  rentDate: calendarDate.optional(),
  deposit: paise,
  walkMinutes: z.number().int().min(0).max(999).optional(),
  phone: z.string().regex(/^\+91[1-9]\d{9}$/).optional(),
  googlePlaceId: z.string().regex(/^[\w-]{16,300}$/).optional(),
  ...Object.fromEntries(FACTS.map((f) => [f, optionalText(120)])),
})
const edit = z.strictObject({ details, from: notGoogle, checkedOn: calendarDate })
  .refine(({ details: d }) => !d.rent === !d.rentDate, { path: ['details', 'rentDate'] })

const forStaff = ({ _id, matchKey, operator, sources, __v, createdAt, updatedAt, ...b }) => ({
  ...b,
  id: _id,
  operator: operator?.name,
  checkedOn: Object.values(sources ?? {}).map((s) => s.checkedOn).sort().at(-1),
})

// Every route on this router is for admins. The guard is on the router, so no route can forget it.
export function adminRoutes({ now }) {
  const router = Router()
  router.use(requireStaff('admin'))
  router.param('id', checkId)
  const by = (req, session) => ({ staff: req.staff, at: now(), session })

  router.get('/pgs', async (req, res) => {
    const pgs = await Building.find().sort('name').populate('operator', 'name').lean()
    res.json({ pgs: pgs.map(forStaff) })
  })

  router.post('/pgs/import', express.text({ type: 'text/csv', limit: RULES.csvLimit }), async (req, res) => {
    if (typeof req.body !== 'string') throw new HttpError(415, 'not_csv')
    res.json({ added: await importPgs({ csv: req.body, confirm: req.query.confirm === 'yes', staff: req.staff, now }) })
  })

  router.put('/pgs/:id', async (req, res) => {
    const { details: { operator, ...rest }, from, checkedOn } = edit.parse(req.body)
    if (checkedOn > todayInIndia(now())) throw new HttpError(400, 'invalid', { fields: [{ field: 'checkedOn', problem: 'future' }] })
    const cleared = Object.fromEntries(Object.keys(details.shape).filter((k) => k !== 'operator').map((k) => [k, undefined]))
    await together(async (session) => {
      const pg = await Building.findById(req.params.id, null, { session })
      if (!pg) throw notFound()
      const owner = await findOrAddOperator(operator, { session })
      const change = String(owner?._id) === String(pg.operator) ? rest : { ...rest, operator: owner?._id }
      await pg.setDetails({ ...cleared, ...change }, { from, checkedOn }).save({ session })
      await logActivity(by(req, session), { action: 'edited_pg', about: pg.name })
    })
    res.json({ ok: true })
  })

  router.put('/pgs/:id/status', async (req, res) => {
    const body = z.strictObject({ status }).parse(req.body)
    await together(async (session) => {
      const pg = await Building.findByIdAndUpdate(req.params.id, { status: body.status }, { session })
      if (!pg) throw notFound()
      await logActivity(by(req, session), { action: 'changed_status', about: pg.name, detail: body.status })
    })
    res.json({ ok: true })
  })

  router.get('/suggestions', async (req, res) => {
    const [found, list] = await Promise.all([
      Suggestion.find({ status: 'new' }).sort('createdAt').limit(200).lean(),
      Building.find({}, 'name earlierNames area address phone').lean(),
    ])
    res.json({
      suggestions: found.map(({ _id, name, area, type, landmark, howKnown, createdAt }) => ({
        id: _id, name, area, type, landmark, howKnown, createdAt,
        similar: compareWithList({ name, area }, list).similar.slice(0, 3).map((b) => ({ name: b.name, area: b.area, address: b.address })),
      })),
    })
  })

  // Added as "Needs checking": a student's word is a lead, not a checked source.
  router.post('/suggestions/:id/add', async (req, res) => {
    const { area } = z.strictObject({ area: z.enum(AREAS) }).parse(req.body)
    await together(async (session) => {
      const taken = await Suggestion.findOneAndUpdate({ _id: req.params.id, status: 'new' }, { status: 'added' }, { session })
      if (!taken) throw notFound()
      const { name, type, landmark } = taken
      const building = new Building({ status: 'needs_checking' }).setDetails(
        { name, area, type, ...(landmark && { address: `Near ${landmark}` }) },
        { from: 'Suggested by a student', checkedOn: todayInIndia(now()) },
      )
      await building.save({ session })
      await Suggestion.updateOne({ _id: taken._id }, { building: building._id }, { session })
      await logActivity(by(req, session), { action: 'added_suggestion', about: name })
    })
    res.json({ ok: true })
  })

  router.post('/suggestions/:id/decline', async (req, res) => {
    const { reason } = z.strictObject({ reason: text(300) }).parse(req.body)
    await together(async (session) => {
      const taken = await Suggestion.findOneAndUpdate({ _id: req.params.id, status: 'new' }, { status: 'declined' }, { session })
      if (!taken) throw notFound()
      await logActivity(by(req, session), { action: 'declined_suggestion', about: taken.name, reason })
    })
    res.json({ ok: true })
  })
  return router
}
