import { Router } from 'express'
import { z } from 'zod'
import { AREAS, PG_TYPES } from '../config/rules.js'
import { requireUser } from '../middleware/access.js'
import { optionalText, text } from '../middleware/fields.js'
import { limiter } from '../middleware/security.js'
import { HOW_KNOWN, Suggestion } from '../models/Suggestion.js'

const body = z.strictObject({
  name: text(120),
  area: z.enum([...AREAS, 'other']),
  type: z.enum(['', ...PG_TYPES]).transform((type) => type || undefined),
  landmark: optionalText(200),
  howKnown: z.enum(HOW_KNOWN),
})

export function suggestionRoutes({ limits }) {
  const router = Router()
  router.use(requireUser, limiter({ ...limits.suggestions, keyGenerator: (req) => req.user.id }))
  router.post('/', async (req, res) => {
    await Suggestion.create({ ...body.parse(req.body), user: req.user._id })
    res.status(201).json({ ok: true })
  })
  return router
}
