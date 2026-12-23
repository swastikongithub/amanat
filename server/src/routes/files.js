import { Router } from 'express'
import { notFound } from '../middleware/errors.js'
import { checkId } from '../middleware/fields.js'
import { Evidence } from '../models/Evidence.js'
import { checkLink } from '../services/files.js'

// Opens a private file. Every wrong link gets the same answer.
export function fileRoutes(deps) {
  const router = Router()
  router.param('file', checkId)
  router.get('/:file', async (req, res) => {
    checkLink(deps, req.params.file, req.user?.id, req.query)
    const file = await Evidence.findOne({ _id: req.params.file, student: req.user._id, deletedAt: null })
    if (!file) throw notFound()
    const body = await deps.files.get(file.copyKey ?? file.key)
    res.set({
      'Content-Type': file.copyKey ? 'image/webp' : file.mime,
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    }).end(body)
  })
  return router
}
