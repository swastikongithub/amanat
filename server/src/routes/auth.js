import { createHash, randomBytes } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { RULES } from '../config/rules.js'
import { staffRole } from '../middleware/access.js'
import { HttpError } from '../middleware/errors.js'
import { limiter } from '../middleware/security.js'
import { COOKIE } from '../middleware/session.js'
import { User } from '../models/User.js'

const random = () => randomBytes(32).toString('base64url')
const yes = z.literal(true)
const publicIntent = z.strictObject({ adult: yes, consent: yes, returnTo: z.string().max(500).optional() })
const staffIntent = z.strictObject({ staff: yes })
const devUsers = Object.fromEntries(['student1', 'student2', 'student3', 'owner1', 'owner2', 'reviewer', 'reviewer2', 'admin'].map((id) => {
  const name = `Test ${id[0].toUpperCase()}${id.slice(1).replace(/(\d)/, ' $1')}`
  return [id, { sub: `dev:${id}`, email: `${id}@example.test`, name }]
}))

// Only a path on our own site. The URL parser catches the tricks: "//", "/\" and hidden tabs.
export function safeReturn(env, returnTo) {
  if (!returnTo?.startsWith('/')) return '/pgs'
  const url = URL.parse(returnTo, env.APP_URL)
  return url?.origin === env.APP_URL ? url.pathname + url.search : '/pgs'
}

export function authRoutes({ env, google, limits, now }) {
  const router = Router()
  router.use(limiter(limits.signin))

  // Returns the address to open next. A new session number stops anyone who planted the old one.
  async function finish(req, { sub, name, ...profile }, intent) {
    const email = profile.email.toLowerCase()
    const role = staffRole(env, email)
    if (intent.staff && !role) return '/staff/signin?problem=not_staff'
    const at = new Date(now())
    const set = { email, name, ...(intent.staff ? { role } : { adultConfirmedAt: at, consentAt: at, consentVersion: RULES.consentVersion }) }
    const user = await User.findOneAndUpdate({ googleId: sub }, { $set: set }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
    if (user.status !== 'active') return '/signin?problem=blocked'
    const { userId, staff } = req.session
    await new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())))
    Object.assign(req.session, intent.staff
      ? { userId, staff: { userId: user.id, until: now() + RULES.staffSessionMs } }
      : { userId: user.id, staff })
    return intent.staff ? '/staff/pgs' : safeReturn(env, intent.returnTo)
  }

  router.post('/google/start', (req, res) => {
    const intent = z.union([publicIntent, staffIntent]).parse(req.body)
    if (!google) throw new HttpError(503, 'google_off')
    const attempt = { state: random(), nonce: random(), verifier: random(), intent }
    req.session.attempt = attempt
    const challenge = createHash('sha256').update(attempt.verifier).digest('base64url')
    res.json({ url: google.authUrl({ state: attempt.state, nonce: attempt.nonce, challenge }) })
  })

  router.get('/google/callback', async (req, res) => {
    const { attempt } = req.session
    delete req.session.attempt
    const page = attempt?.intent.staff ? '/staff/signin' : '/signin'
    if (!attempt || req.query.state !== attempt.state) return res.redirect(`${page}?problem=expired`)
    if (req.query.error || typeof req.query.code !== 'string') return res.redirect(`${page}?problem=cancelled`)
    let profile
    try {
      profile = await google.exchange({ code: req.query.code, verifier: attempt.verifier })
    } catch (err) {
      req.log.warn({ err }, 'Google refused a sign-in')
    }
    if (!profile?.emailVerified || profile.nonce !== attempt.nonce) return res.redirect(`${page}?problem=google`)
    res.redirect(await finish(req, profile, attempt.intent))
  })

  // loadEnv refuses to start the live site with this switched on.
  if (env.ALLOW_DEV_SIGNIN) {
    router.post('/dev', async (req, res) => {
      const { user, ...intent } = req.body ?? {}
      const profile = devUsers[z.enum(Object.keys(devUsers)).parse(user)]
      res.json({ url: await finish(req, profile, z.union([publicIntent, staffIntent]).parse(intent)) })
    })
  }

  router.post('/signout', (req, res, next) => {
    req.session.destroy((err) => (err ? next(err) : res.clearCookie(COOKIE, { path: '/api' }).json({ ok: true })))
  })
  router.post('/staff/signout', (req, res) => {
    delete req.session.staff
    res.json({ ok: true })
  })
  return router
}
