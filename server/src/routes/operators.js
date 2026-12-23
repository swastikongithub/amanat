import { Router } from 'express'
import { notFound } from '../middleware/errors.js'
import { checkId } from '../middleware/fields.js'
import { Building } from '../models/Building.js'
import { Operator } from '../models/Operator.js'
import { publishedFor } from '../services/publicInfo.js'
import { whenPublic } from './reviews.js'

// One owner with all their PGs.
export function operatorRoutes({ env }) {
  const router = Router()
  router.use(whenPublic(env))
  router.param('id', checkId)
  router.get('/:id', async (req, res) => {
    const operator = await Operator.findById(req.params.id).lean()
    if (!operator) throw notFound()
    const pgs = await Building.find({ operator: operator._id, status: { $ne: 'hidden' } }).sort('name').lean()
    if (!pgs.length) throw notFound()
    const published = await publishedFor([operator._id, ...pgs.map((p) => p._id)])
    res.json({
      operator: {
        id: operator._id, name: operator.name, earlierNames: operator.earlierNames, record: published(operator._id).record, replies: published(operator._id).replies,
        pgs: pgs.map((p) => ({ id: p._id, name: p.name, earlierNames: p.earlierNames, type: p.type, area: p.area, record: { ...published(p._id).record, lines: undefined } })),
      },
    })
  })
  return router
}
