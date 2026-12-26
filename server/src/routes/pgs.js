import { Router } from 'express'
import { z } from 'zod'
import { AREAS, RULES } from '../config/rules.js'
import { plain } from '../domain/duplicates.js'
import { notFound } from '../middleware/errors.js'
import { checkId } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { Building, FACTS } from '../models/Building.js'
import { allScores, ownerSays, publishedFor, questionsOfPg, reviewsOfPg } from '../services/publicInfo.js'

const query = z.strictObject({
  q: z.string().max(100).default(''),
  area: z.enum(['', ...AREAS]).default(''),
  who: z.enum(['', 'boys', 'girls']).default(''),
  max: z.union([z.literal(''), z.coerce.number().int().positive()]).default(''),
  sort: z.enum(['cost', 'walk', 'deposit', 'reviews']).optional(),
})

// Only these leave the server. The phone number, place ID and sources are for staff.
const inList = (b) => ({ id: b._id, name: b.name, area: b.area, type: b.type, status: b.status, walkMinutes: b.walkMinutes, rent: b.rent, gateCloses: b.gateCloses })
const onPage = (b) => ({
  ...inList(b),
  earlierNames: b.earlierNames,
  address: b.address,
  operator: b.operator && { id: b.operator._id, name: b.operator.name },
  rentDate: b.rentDate,
  deposit: b.deposit,
  facts: Object.fromEntries(FACTS.map((f) => [f, b[f]])),
})

// Lowest first, unknown last, then by name.
const by = (value) => (a, b) => (value(a) ?? Infinity) - (value(b) ?? Infinity) || a.name.localeCompare(b.name)
const TIERS = { stars: 0, early: 0, counts: 1, few: 2, none: 3 }
const ORDER = {
  cost: (b) => b.cost?.total ?? b.rent,
  walk: (b) => b.walkMinutes,
  // Rated PGs by rating, then the ones with counts only by the share that came back in full, then the rest.
  deposit: ({ record: { tier, rating, full, cases } }) => TIERS[tier] * 10 - (rating ?? (cases ? full / cases : 0)),
  reviews: (b) => (b.reviews.score ? -b.reviews.score : undefined),
}

export function pgRoutes({ env, limits, now }) {
  const router = Router()
  router.param('id', checkId)
  router.use(limiter(limits.search))

  // Shared by everyone who searches, so that a crowd does not read every review again and again.
  let scores = { until: 0 }
  const reviewScores = () => {
    if (now() >= scores.until) {
      const all = allScores()
      scores = { until: now() + RULES.scoresMs, all }
      all.catch(() => { scores = { until: 0 } })
    }
    return scores.all
  }

  // What students reported about these PGs. Nothing of it leaves the server while it is switched off.
  const addPublic = async (list) => {
    if (!env.PUBLIC_RATINGS) return list
    const [published, reviews] = await Promise.all([publishedFor(list.map((b) => b._id), { short: true }), reviewScores()])
    return list.map((b) => {
      const { record, cost } = published(b._id)
      return { ...b, record, cost: cost && { total: cost.total, students: cost.students }, reviews: reviews.get(String(b._id)) ?? { count: 0 } }
    })
  }

  router.get('/', async (req, res) => {
    const { q, area, who, max, sort: asked } = query.parse(req.query)
    // While ratings are switched off, an old address that asks for an order by ratings gets the usual one.
    const sort = env.PUBLIC_RATINGS ? asked ?? 'deposit' : asked === 'cost' ? 'cost' : 'walk'
    const found = await Building.find({
      status: { $ne: 'hidden' },
      ...(area && { area }),
      // null: nobody knows yet who it is for, so it may fit.
      ...(who && { type: { $in: [who, 'co-living', null] } }),
    }, 'name earlierNames area type status walkMinutes rent gateCloses').lean()
    const words = plain(q).split(' ')
    const named = found.filter((b) => { const names = plain([b.name, ...b.earlierNames, b.area].join(' ')); return words.every((w) => names.includes(w)) })
    const matches = (await addPublic(named))
      .filter((b) => !max || (b.cost?.total ?? b.rent ?? Infinity) <= max * 100)
      .sort(by(ORDER[sort]))
    // Reads every PG and sends at most 300. The page says so when there are more.
    res.json({ total: matches.length, ...(env.PUBLIC_RATINGS && { sort }), pgs: matches.slice(0, RULES.searchResults).map((b) => ({ ...inList(b), record: b.record, cost: b.cost, reviews: b.reviews })) })
  })

  router.get('/:id', async (req, res) => {
    const found = await Building.findOne({ _id: req.params.id, status: { $ne: 'hidden' } }).populate('operator', 'name').lean()
    if (!found) throw notFound()
    if (!env.PUBLIC_RATINGS) return res.json({ pg: onPage(found) })
    const [published, reviews, questions, says] = await Promise.all([publishedFor([found._id, found.operator?._id]), reviewsOfPg(found._id, req.user), questionsOfPg(found._id), ownerSays(found._id)])
    const page = onPage(found)
    const { record, cost } = published(found._id)
    // An owner's record covers all their PGs, and shows on each of them.
    const { lines, ...together } = found.operator ? published(found.operator._id).record : {}
    res.json({ pg: { ...page, operator: page.operator && { ...page.operator, record: together }, record, cost, reviews, questions, says } })
  })
  return router
}
