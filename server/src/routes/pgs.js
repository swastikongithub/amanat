import { Router } from 'express'
import { z } from 'zod'
import { AREAS, RULES } from '../config/rules.js'
import { plain } from '../domain/duplicates.js'
import { notFound } from '../middleware/errors.js'
import { checkId } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { Building, FACTS } from '../models/Building.js'

const query = z.strictObject({
  q: z.string().max(100).default(''),
  area: z.enum(['', ...AREAS]).default(''),
  who: z.enum(['', 'boys', 'girls']).default(''),
  max: z.union([z.literal(''), z.coerce.number().int().positive()]).default(''),
  sort: z.enum(['cost', 'walk']).default('cost'),
})

// Only these leave the server. The phone number, place ID and sources are for staff.
const inList = (b) => ({ id: b._id, name: b.name, area: b.area, type: b.type, status: b.status, walkMinutes: b.walkMinutes, rent: b.rent })
const onPage = (b) => ({
  ...inList(b),
  earlierNames: b.earlierNames,
  operator: b.operator?.name,
  rentDate: b.rentDate,
  deposit: b.deposit,
  facts: Object.fromEntries(FACTS.map((f) => [f, b[f]])),
})

const lowest = (key) => (a, b) => (a[key] ?? Infinity) - (b[key] ?? Infinity) || a.name.localeCompare(b.name)

export function pgRoutes({ limits }) {
  const router = Router()
  router.param('id', checkId)
  router.use(limiter(limits.search))

  router.get('/', async (req, res) => {
    const { q, area, who, max, sort } = query.parse(req.query)
    const found = await Building.find({
      status: { $ne: 'hidden' },
      ...(area && { area }),
      ...(who && { type: { $in: [who, 'co-living'] } }),
      ...(max && { rent: { $lte: max * 100 } }),
    }, 'name earlierNames area type status walkMinutes rent').lean()
    const words = plain(q).split(' ')
    const matches = found
      .filter((b) => { const names = plain([b.name, ...b.earlierNames, b.area].join(' ')); return words.every((w) => names.includes(w)) })
      .sort(lowest(sort === 'walk' ? 'walkMinutes' : 'rent'))
    // shortcut: reads every PG and sends at most 300, add pages when the list grows past that.
    res.json({ total: matches.length, pgs: matches.slice(0, RULES.searchResults).map(inList) })
  })

  router.get('/:id', async (req, res) => {
    const found = await Building.findOne({ _id: req.params.id, status: { $ne: 'hidden' } }).populate('operator', 'name').lean()
    if (!found) throw notFound()
    res.json({ pg: onPage(found) })
  })
  return router
}
