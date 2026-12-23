import { Router } from 'express'

export function meRoutes({ env }) {
  const router = Router()
  router.get('/', ({ user, staff }, res) => res.json({
    user: user?.consentAt ? { name: user.name, email: user.email, language: user.language } : null,
    staff: staff && { name: staff.user.name, role: staff.role },
    devSignIn: env.ALLOW_DEV_SIGNIN,
  }))
  return router
}
