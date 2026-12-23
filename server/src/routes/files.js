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
    // Staff links carry a mark of their own. The server gave them out only after the checks for staff.
    const staff = req.staff && checkLink(deps, req.params.file, `staff:${req.staff.user.id}`, req.query)
    if (!staff && !(req.user && checkLink(deps, req.params.file, req.user.id, req.query))) throw notFound()
    const file = await Evidence.findOne({ _id: req.params.file, ...(!staff && { student: req.user._id }), deletedAt: null })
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
