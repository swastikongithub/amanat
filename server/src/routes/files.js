import { Router } from 'express'
import { notFound } from '../middleware/errors.js'
import { checkId } from '../middleware/fields.js'
import { Evidence } from '../models/Evidence.js'
import { OwnerFile } from '../models/OwnerFile.js'
import { checkLink } from '../services/files.js'

// Opens a private file. Every wrong link gets the same answer.
export function fileRoutes(deps) {
  const router = Router()
  router.param('file', checkId)
  router.get('/:file', async (req, res) => {
    // Staff links carry a mark of their own. The server gave them out only after the checks for staff.
    // The same goes for the owner of a PG, for files that the student agreed to.
    const opens = (viewer) => checkLink(deps, req.params.file, viewer, req.query)
    const staff = req.staff && opens(`staff:${req.staff.user.id}`)
    const owner = req.user && opens(`owner:${req.user.id}`)
    if (!staff && !owner && !(req.user && opens(req.user.id))) throw notFound()
    const file = await Evidence.findOne({ _id: req.params.file, ...(!staff && !owner && { student: req.user._id }), deletedAt: null }) ?? (staff && await OwnerFile.findById(req.params.file))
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
