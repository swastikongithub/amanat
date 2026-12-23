import { Router } from 'express'
import { requireStaff } from '../middleware/access.js'

// Every route on this router is for admins. The guard is on the router, so no route can forget it.
export function adminRoutes() {
  const router = Router()
  router.use(requireStaff('admin'))
  router.get('/pgs', (req, res) => res.json({ pgs: [] }))
  return router
}
