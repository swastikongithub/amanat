import express, { Router } from 'express'
import { z } from 'zod'
import { RULES } from '../config/rules.js'
import { todayInIndia } from '../domain/dates.js'
import { averageOf } from '../domain/studentReviews.js'
import { requireUser } from '../middleware/access.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { calendarDate, checkId, optionalText, text } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { Activity } from '../models/Activity.js'
import { Building } from '../models/Building.js'
import { OwnerClaim } from '../models/OwnerClaim.js'
import { OwnerFile } from '../models/OwnerFile.js'
import { OwnerWords } from '../models/OwnerWords.js'
import { Stay } from '../models/Stay.js'
import { makeLink, saveFile } from '../services/files.js'
import { answerStay, enterCode, ownerCase, pgsOf, replyToCase, showToOwner, waitingFor } from '../services/owners.js'
import { publicReviews, publishedFor } from '../services/publicInfo.js'

const id = z.string().regex(/^[0-9a-f]{24}$/)
const file = id.optional()
const reply = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('returned'), amount: z.number().int().min(100).max(100_000_000), on: calendarDate, text: optionalText(1000), file: id }),
  z.strictObject({ kind: z.literal('kept'), text: z.string().trim().min(10).max(1000), file }),
  z.strictObject({ kind: z.literal('will_pay'), text: optionalText(1000), file }),
  z.strictObject({ kind: z.literal('not_here'), text: optionalText(1000), file }),
])

// What the owner of a PG can do. Until our call has proven who they are, that is only claiming it.
export function ownerRoutes(deps) {
  const { env, limits, now } = deps
  const router = Router()
  router.use(requireUser)
  for (const name of ['claim', 'case', 'stay', 'review', 'pg', 'file']) router.param(name, checkId)
  const today = () => todayInIndia(now())

  router.get('/claims', async (req, res) => {
    const claims = await OwnerClaim.find({ user: req.user._id }).sort('-sentAt').populate('building', 'name').lean()
    res.json({ claims: claims.map((c) => ({ id: c._id, pg: { id: c.building._id, name: c.building.name }, status: c.status, reason: c.reason, codeUntil: c.code?.until })) })
  })
  router.post('/claims', limiter({ ...limits.claims, keyGenerator: (req) => req.user.id }), async (req, res) => {
    const body = z.strictObject({ building: id, name: text(80), role: z.enum(['owner', 'manager', 'caretaker']) }).parse(req.body)
    if (!await Building.exists({ _id: body.building, status: { $ne: 'hidden' } })) throw notFound()
    // The proof of a tenant must never come from the tenant.
    if (await Stay.exists({ student: req.user._id, building: body.building })) throw new HttpError(409, 'lived_here')
    const old = await OwnerClaim.findOne({ user: req.user._id, building: body.building })
    if (old && !['refused', 'ended'].includes(old.status)) throw new HttpError(409, 'already_claimed')
    const claim = old ?? new OwnerClaim({ user: req.user._id, building: body.building })
    await claim.set({ name: body.name, role: body.role, status: 'new', sentAt: new Date(now()), reason: undefined, call: undefined, code: undefined }).save()
    res.status(201).json({ id: claim.id })
  })
  router.post('/claims/:claim/code', async (req, res) => {
    const { code } = z.strictObject({ code: z.string().regex(/^\d{6}$/) }).parse(req.body)
    const claim = await OwnerClaim.findOne({ _id: req.params.claim, user: req.user._id })
    if (!claim) throw notFound()
    await enterCode({ env, now, claim, code })
    res.json({ ok: true })
  })

  // From here on, only for PGs that this person was verified for. Checked again on every request.
  router.use(async (req, res, next) => {
    req.pgs = await pgsOf(req.user._id)
    next(req.pgs.length ? undefined : new HttpError(403, 'not_verified'))
  })

  router.get('/', async (req, res) => {
    const pgs = await Building.find({ _id: { $in: req.pgs } }, 'name').sort('name').lean()
    const [published, reviews, words] = await Promise.all([
      env.PUBLIC_RATINGS ? publishedFor(req.pgs) : () => ({}), env.PUBLIC_RATINGS ? publicReviews(req.pgs) : [], OwnerWords.find({ building: { $in: req.pgs } }).lean(),
    ])
    const said = (building, review) => { const w = words.find((x) => x.building.equals(building) && String(x.review) === String(review)); return w && { text: w.text, status: w.status, reason: w.reason } }
    res.json({
      pgs: await Promise.all(pgs.map(async (pg) => {
        const { cases, stays } = await waitingFor(pg._id, req.user._id)
        const { record, better } = published(pg._id)
        return {
          id: pg._id, name: pg.name, record: record && { ...record, lines: undefined }, better, says: said(pg._id, null), cases: cases.map((c) => showToOwner(c, today())), stays,
          // Nothing here says who wrote a review, when they lived there, or what they proved it with.
          reviews: reviews.filter((r) => r.building.equals(pg._id)).map((r) => ({ id: r._id, average: averageOf(r.scores), text: r.text, reply: said(pg._id, r._id) })),
        }
      })),
    })
  })

  router.get('/cases/:case', async (req, res) => res.json({ case: showToOwner(await ownerCase(req.pgs, req.params.case), today()) }))
  router.get('/cases/:case/files/:file/link', async (req, res) => {
    const doc = await ownerCase(req.pgs, req.params.case)
    const shared = doc.shared.find((s) => s.agreed && s.file.equals(req.params.file))
    if (!shared) throw notFound()
    await Activity.create({ at: now(), who: req.user._id, role: 'owner', action: 'opened_file', about: doc.building.name, detail: shared.type, reason: 'owner', student: doc.student })
    res.json({ url: makeLink(deps, req.params.file, `owner:${req.user.id}`) })
  })
  // One file, in one piece. It goes with the next reply.
  router.post('/cases/:case/file', limiter({ ...limits.uploads, keyGenerator: (req) => req.user.id }), express.raw({ type: 'application/octet-stream', limit: RULES.fileBytes }), async (req, res) => {
    const doc = await ownerCase(req.pgs, req.params.case)
    if (!Buffer.isBuffer(req.body)) throw new HttpError(415, 'wrong_type')
    const saved = await saveFile(deps, req.body, `owner/${doc.id}`)
    res.status(201).json({ id: (await OwnerFile.create({ ...saved, case: doc._id, owner: req.user._id })).id })
  })
  router.post('/cases/:case/reply', async (req, res) => {
    const body = reply.parse(req.body)
    if (body.on > today()) throw new HttpError(400, 'invalid', { fields: [{ field: 'on', problem: 'range' }] })
    await replyToCase({ doc: await ownerCase(req.pgs, req.params.case), user: req.user, body, now })
    res.json({ ok: true })
  })

  router.post('/stays/:stay/answer', async (req, res) => {
    const { lived } = z.strictObject({ lived: z.boolean() }).parse(req.body)
    const stay = await Stay.findOne({ _id: req.params.stay, building: { $in: req.pgs }, student: { $ne: req.user._id }, 'ownerAsk.at': { $exists: true }, 'ownerAsk.answer': { $exists: false } })
    if (!stay) throw notFound()
    await answerStay({ stay, user: req.user, lived, now })
    res.json({ ok: true })
  })

  // One reply for each review, and a few words beside the record. A checker reads both before anyone else.
  const say = async (req, res, building, review) => {
    if (!env.PUBLIC_RATINGS || !req.pgs.some((b) => b.equals(building))) throw notFound()
    const body = z.strictObject({ text: z.string().trim().min(10).max(600) }).parse(req.body)
    const old = await OwnerWords.findOne({ building, review })
    if (review && old && old.status !== 'refused') throw new HttpError(409, 'one_reply')
    const words = old ?? new OwnerWords({ building, review })
    await words.set({ text: body.text, by: req.user._id, status: 'waiting', reason: undefined, sentAt: new Date(now()) }).save()
      .catch((err) => { throw err.code === 11000 ? new HttpError(409, 'one_reply') : err })
    res.status(201).json({ ok: true })
  }
  router.post('/reviews/:review/reply', async (req, res) => {
    const review = (await publicReviews(req.pgs)).find((r) => r._id.equals(req.params.review))
    if (!review) throw notFound()
    await say(req, res, review.building, review._id)
  })
  router.post('/pgs/:pg/says', (req, res) => say(req, res, req.params.pg, null))
  return router
}
