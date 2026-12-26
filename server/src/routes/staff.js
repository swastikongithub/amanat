import express, { Router } from 'express'
import { z } from 'zod'
import { AREAS, PG_STATUSES, PG_TYPES, RULES } from '../config/rules.js'
import { todayInIndia } from '../domain/dates.js'
import { compareWithList } from '../domain/duplicates.js'
import { checkTemplate, usable } from '../domain/messages.js'
import { source } from '../domain/pgCsv.js'
import { requireStaff } from '../middleware/access.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { calendarDate, checkId, optionalText, text } from '../middleware/fields.js'
import { Activity, logActivity } from '../models/Activity.js'
import { Building, FACTS } from '../models/Building.js'
import { OwnerClaim } from '../models/OwnerClaim.js'
import { findOrAddOperator } from '../models/Operator.js'
import { LANGUAGES, MESSAGE_TYPES } from '../models/Case.js'
import { Suggestion } from '../models/Suggestion.js'
import { Template } from '../models/Template.js'
import { importPgs } from '../services/importPgs.js'
import { closeClaim, recordCall } from '../services/owners.js'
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
  type: z.enum(PG_TYPES).optional(),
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
export function adminRoutes({ env, now }) {
  const router = Router()
  router.use(requireStaff('admin'))
  router.param('id', checkId)
  const by = (req, session) => ({ staff: req.staff, at: now(), session })

  router.get('/pgs', async (req, res) => {
    const [pgs, owners] = await Promise.all([Building.find().sort('name').populate('operator', 'name').lean(), OwnerClaim.find({ status: 'verified' }, 'building name role').lean()])
    res.json({ pgs: pgs.map((pg) => ({ ...forStaff(pg), owners: owners.filter((o) => o.building.equals(pg._id)).map((o) => ({ id: o._id, name: o.name, role: o.role })) })) })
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

  // Messages to PG owners. New words are always a new version, and a version is used only after a lawyer approved it.
  router.param('type', (req, res, next, type) => next(MESSAGE_TYPES.includes(type) ? undefined : notFound()))
  router.param('language', (req, res, next, language) => next(LANGUAGES.includes(language) ? undefined : notFound()))

  router.get('/templates', async (req, res) => {
    const all = await Template.find().lean()
    res.json({
      templates: MESSAGE_TYPES.flatMap((type) => LANGUAGES.map((language) => {
        const versions = all.filter((x) => x.type === type && x.language === language).sort((a, b) => b.version - a.version)
        const [last] = versions
        const status = !last ? 'not_written' : last.approvedOn ? 'approved' : language === 'en' ? 'with_lawyer' : 'needs_speaker'
        return { type, language, status, version: last?.version, text: last?.text, approvedBy: last?.approvedBy, approvedOn: last?.approvedOn, usedVersion: usable(versions)?.version }
      })),
    })
  })

  router.put('/templates/:type/:language', async (req, res) => {
    const { text: words } = z.strictObject({ text: text(4000) }).parse(req.body)
    const places = checkTemplate(words)
    if (places.length) throw new HttpError(400, 'unknown_places', { places })
    const { type, language } = req.params
    await together(async (session) => {
      const last = await Template.findOne({ type, language }, null, { session }).sort('-version')
      await Template.create([{ type, language, version: (last?.version ?? 0) + 1, text: words }], { session })
      await logActivity(by(req, session), { action: 'wrote_message', about: type, detail: language })
    })
    res.json({ ok: true })
  })

  router.post('/templates/:type/:language/approve', async (req, res) => {
    const body = z.strictObject({ version: z.number().int().positive(), approvedBy: text(120) }).parse(req.body)
    const { type, language } = req.params
    await together(async (session) => {
      const last = await Template.findOne({ type, language }, null, { session }).sort('-version')
      if (last?.version !== body.version || last.approvedOn) throw notFound()
      await last.set({ approvedBy: body.approvedBy, approvedOn: todayInIndia(now()) }).save({ session })
      await logActivity(by(req, session), { action: 'approved_message', about: type, detail: language, reason: body.approvedBy })
    })
    res.json({ ok: true })
  })
  // Owner claims. The number to call must come from somewhere else than the person who claims the PG.
  router.param('claim', checkId)
  const claimOf = async (req) => {
    const claim = await OwnerClaim.findById(req.params.claim).populate([{ path: 'building', select: 'name area address phone' }, { path: 'user', select: 'email' }])
    if (!claim) throw notFound()
    return claim
  }
  router.get('/claims/:claim', async (req, res) => {
    const c = await claimOf(req)
    const others = await OwnerClaim.find({ building: c.building._id, status: 'verified', _id: { $ne: c._id } }, 'name role').lean()
    res.json({
      claim: {
        id: c._id, pg: c.building.name, area: c.building.area, address: c.building.address, phone: c.building.phone, name: c.name, role: c.role, email: c.user?.email, status: c.status, sentAt: c.sentAt,
        call: c.call && { at: c.call.at, number: c.call.number, source: c.call.source }, verifiedAt: c.verifiedAt, reason: c.reason, others: others.map(({ name, role }) => ({ name, role })),
      },
    })
  })
  router.post('/claims/:claim/call', async (req, res) => {
    const body = z.strictObject({ number: z.string().trim().regex(/^\+?[\d\s-]{8,20}$/), source: text(300) }).parse(req.body)
    res.json({ code: await recordCall({ env, now, claim: await claimOf(req), staff: req.staff, ...body }) })
  })
  router.post('/claims/:claim/close', async (req, res) => {
    const { reason } = z.strictObject({ reason: z.string().trim().min(10).max(1000) }).parse(req.body)
    await closeClaim({ now, claim: await claimOf(req), staff: req.staff, reason })
    res.json({ ok: true })
  })

  // Who did what, newest first. There is no way to change or remove a line.
  router.get('/log', async (req, res) => {
    const { before } = z.strictObject({ before: z.iso.datetime().optional() }).parse(req.query)
    const lines = await Activity.find(before ? { at: { $lt: new Date(before) } } : {}).sort('-at').limit(RULES.logLines).populate('who', 'name').lean()
    res.json({ lines: lines.map((l) => ({ id: l._id, at: l.at, who: l.who?.name, role: l.role, action: l.action, about: l.about, detail: l.detail, reason: l.reason })), more: lines.length === RULES.logLines })
  })
  return router
}
