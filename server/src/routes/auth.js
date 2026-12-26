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
const returnTo = z.string().max(500).optional()
// Three ways in: somebody new who gave both answers, somebody who has a record, and staff. Never a mix of them.
// same: they were at Google a moment ago, and chose an account that has no record yet.
const newIntent = z.strictObject({ adult: yes, consent: yes, same: yes.optional(), returnTo })
const knownIntent = z.strictObject({ signIn: yes, returnTo })
const staffIntent = z.strictObject({ staff: yes })
const anyIntent = z.union([newIntent, knownIntent, staffIntent])
// Test users: student1, student2 and so on, owner1 and so on, reviewer, reviewer2 and admin.
const devUser = z.string().regex(/^((student|owner)\d{1,5}|reviewer2?|admin)$/).transform((id) => ({
  sub: `dev:${id}`, email: `${id}@example.test`, name: `Test ${id[0].toUpperCase()}${id.slice(1).replace(/(\d+)/, ' $1')}`,
}))

// Only a path on our own site, or nothing. The URL parser catches the tricks: "//", "/\" and hidden tabs.
// It also works out the dots, and "/.//other.site" becomes "//other.site". A browser reads that as another site.
function safePath(env, path) {
  if (!path?.startsWith('/')) return null
  const url = URL.parse(path, env.APP_URL)
  return url?.origin === env.APP_URL && !url.pathname.startsWith('//') ? url.pathname + url.search + url.hash : null
}

// The sign-in page says what went wrong, and still knows the page they came from.
function problemPage(env, intent, problem) {
  const next = safePath(env, intent?.returnTo)
  return `${intent?.staff ? '/staff/signin' : '/signin'}?problem=${problem}${next ? `&next=${encodeURIComponent(next)}` : ''}`
}

export const CALLBACK = '/google/callback'

// The account that somebody without a record just chose, so that they need not choose it again after the two questions.
// It stays in their own browser for a few minutes: we save nothing about them. It only says whom to ask Google about, and lets nobody in.
const SAME = 'amanat.same'
function sameOf(req) {
  const [, value] = new RegExp(`(?:^|; )${SAME}=([^;]+)`).exec(req.headers.cookie) ?? []
  try { return value && decodeURIComponent(value) } catch { return undefined }
}

// Google sends a person to this address, not our own code. So whatever goes wrong there opens the sign-in again, in words.
export const callbackFailed = (env) => (err, req, res, next) => {
  if (req.method !== 'GET' || res.headersSent) return next(err)
  if (!(err instanceof HttpError)) req.log.error({ err }, 'a sign-in failed')
  res.redirect(problemPage(env, req.intent ?? req.session?.attempts?.[req.query.state]?.intent, 'google'))
}

export function authRoutes({ env, google, limits, now }) {
  const router = Router()
  const sameCookie = () => ({ path: '/api/auth', httpOnly: true, sameSite: 'lax', secure: env.APP_URL.startsWith('https:') })
  router.use(limiter(limits.signin))

  // Returns the address to open next. A new session number stops anyone who planted the old one.
  async function finish(req, res, { sub, name, ...profile }, intent) {
    const email = profile.email.toLowerCase()
    const role = staffRole(env, email)
    if (intent.staff && !role) return problemPage(env, intent, 'not_staff')
    const at = new Date(now())
    const agreed = intent.consent ? { adultConfirmedAt: at, consentAt: at, consentVersion: RULES.consentVersion } : {}
    // "Sign in" finds only somebody who has agreed before. For anybody else it saves nothing.
    const user = intent.signIn
      ? await User.findOneAndUpdate({ googleId: sub, consentAt: { $ne: null } }, { $set: { email, name } }, { returnDocument: 'after' })
      : await User.findOneAndUpdate({ googleId: sub }, { $set: { email, name, ...(intent.staff && { role }) }, $setOnInsert: agreed }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
    if (!user) {
      res.cookie(SAME, sub, { ...sameCookie(), maxAge: RULES.sameAccountMs })
      return problemPage(env, intent, 'no_record')
    }
    if (user.status !== 'active') return '/signin?problem=blocked'
    // What somebody agreed to, and when, is written once. A staff account has not agreed to anything yet, so it gets it here.
    const isNew = !!intent.consent && (!user.consentAt || user.consentAt.getTime() === at.getTime())
    if (intent.consent) await User.updateOne({ _id: user._id, consentAt: null }, { $set: agreed })
    const { userId, staff } = req.session
    await new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())))
    Object.assign(req.session, intent.staff
      ? { userId, staff: { userId: user.id, until: now() + RULES.staffSessionMs } }
      : { userId: user.id, staff })
    if (intent.staff) return '/staff'
    res.clearCookie(SAME, sameCookie())
    // Somebody new has nothing on My deposit yet, so they start with the form.
    const asked = safePath(env, intent.returnTo) ?? '/me'
    return `/signin?in=${isNew ? 'new' : 'back'}&next=${encodeURIComponent(isNew && asked === '/me' ? '/me/start' : asked)}`
  }

  router.post('/google/start', (req, res) => {
    const intent = anyIntent.parse(req.body)
    if (!google) throw new HttpError(503, 'google_off')
    // Google leads back to APP_URL only. On a phone that is testing, that would be an empty page.
    if (req.get('origin') !== env.APP_URL) throw new HttpError(503, 'google_elsewhere')
    // One for each window, so that two of them do not end each other.
    const [state, attempt] = [random(), { nonce: random(), verifier: random(), intent }]
    const others = Object.entries(req.session.attempts ?? {}).slice(1 - RULES.signInWindows)
    req.session.attempts = Object.fromEntries([...others, [state, attempt]])
    const challenge = createHash('sha256').update(attempt.verifier).digest('base64url')
    res.json({ url: google.authUrl({ state, nonce: attempt.nonce, challenge, same: intent.same && sameOf(req) }) })
  })

  router.get(CALLBACK, async (req, res) => {
    const { attempts } = req.session
    const attempt = attempts && Object.hasOwn(attempts, req.query.state) ? attempts[req.query.state] : undefined
    req.intent = attempt?.intent
    if (attempt) delete attempts[req.query.state]
    const stop = (problem) => res.redirect(problemPage(env, attempt?.intent, problem))
    // Another window was faster, or somebody went back to Google's page. They are in, so nothing went wrong.
    if (!attempt) return req.user ? res.redirect('/me') : stop('expired')
    if (req.query.error || typeof req.query.code !== 'string') return stop('cancelled')
    let profile
    try {
      profile = await google.exchange({ code: req.query.code, verifier: attempt.verifier })
    } catch (err) {
      req.log.warn({ err }, 'Google refused a sign-in')
    }
    if (!profile?.emailVerified || profile.nonce !== attempt.nonce) return stop('google')
    res.redirect(await finish(req, res, profile, attempt.intent))
  })

  // loadEnv refuses to start the live site with this switched on.
  if (env.ALLOW_DEV_SIGNIN) {
    router.post('/dev', async (req, res) => {
      const { user, ...intent } = req.body ?? {}
      const profile = devUser.parse(user)
      res.json({ url: await finish(req, res, profile, anyIntent.parse(intent)) })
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
