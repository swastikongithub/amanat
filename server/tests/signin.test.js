import { Writable } from 'node:stream'
import session from 'express-session'
import mongoose from 'mongoose'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { createLogger } from '../src/middleware/logger.js'
import { User } from '../src/models/User.js'
import { createGoogle } from '../src/services/google.js'
import { ORIGIN, fakeGoogle, post, signIn, testApp, testEnv, useDb } from './helpers.js'

useDb()

const agree = { adult: true, consent: true }
const known = { signIn: true }
// A browser reads each of these as another site. The last ones turn into "//" only when the dots in them are worked out.
const ELSEWHERE = [
  'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)',
  '/.//evil.example', '/x/..//evil.example', '/%2e//evil.example', '/.\\\\evil.example', '/./\\evil.example', '/x/%2E%2e/\\evil.example', '/.///evil.example',
]
const start = (agent, body) => post(agent, '/api/auth/google/start', body)
const stateOf = (res) => new URL(res.body.url).searchParams.get('state')
// Goes to Google and back. Gives the page that opens next.
async function through(agent, user, intent) {
  const state = stateOf(await start(agent, intent))
  return (await agent.get(`/api/auth/google/callback?code=${user}&state=${state}`)).headers.location
}
// The page that opens after a sign-in: a moment of light, and then `path`.
const arrive = (path, how = 'back') => `/signin?in=${how}&next=${encodeURIComponent(path)}`
const whoIs = async (agent) => (await agent.get('/api/me')).body.user
const userOf = (code) => User.findOne({ googleId: `google:${code}` }).lean()
// Somebody who agreed to an older text, a while ago.
const LONG_AGO = { adultConfirmedAt: new Date('2026-08-01'), consentAt: new Date('2026-08-02'), consentVersion: 'older' }
const addUser = (code, change) => User.create({ googleId: `google:${code}`, name: 'Test Old Name', email: `old-${code}@example.test`, ...change })

describe('signing in with Google', () => {
  it.each([
    {}, { adult: true }, { consent: true }, { adult: false, consent: true }, { adult: true, consent: false },
    { signIn: false }, { signIn: true, same: true }, { same: true }, { signIn: 'yes' }, { signIn: true, adult: true }, { signIn: true, consent: true }, { signIn: true, ...agree }, { signIn: true, staff: true }, { staff: true, ...agree },
  ])('needs both answers, or an account that is there already, and never a mix: %j', async (body) => {
    expect((await start(request(testApp()), body)).status).toBe(400)
    expect(await User.countDocuments()).toBe(0)
  })

  it('creates one account, keeps the consent, and returns to the page they came from', async () => {
    const agent = request.agent(testApp())
    for (let i = 0; i < 2; i++) {
      const state = stateOf(await start(agent, { ...agree, returnTo: '/pgs/new?x=1#reviews' }))
      const back = await agent.get(`/api/auth/google/callback?code=student1&state=${state}`)
      expect(back.headers.location).toBe(arrive('/pgs/new?x=1#reviews', i ? 'back' : 'new'))
    }
    const users = await User.find()
    expect(users).toHaveLength(1)
    expect(users[0]).toMatchObject({ email: 'student1@example.test', role: 'student', consentVersion: expect.any(String), consentAt: expect.any(Date), adultConfirmedAt: expect.any(Date) })
    const me = await agent.get('/api/me')
    expect(me.body.user).toMatchObject({ name: 'Test Student 1' })
    expect(JSON.stringify(me.body)).not.toContain('google')
  })

  it.each(ELSEWHERE)('never sends anyone to %s', async (returnTo) => {
    const agent = request.agent(testApp())
    const state = stateOf(await start(agent, { ...agree, returnTo }))
    expect((await agent.get(`/api/auth/google/callback?code=student1&state=${state}`)).headers.location).toBe(arrive('/me'))
  })

  it('refuses a forged, reused or missing reply', async () => {
    const agent = request.agent(testApp())
    const state = stateOf(await start(agent, agree))
    const reply = async (who, query) => (await who.get(`/api/auth/google/callback?${query}`)).headers.location
    expect(await reply(request(testApp()), `code=student1&state=${state}`)).toBe('/signin?problem=expired')
    expect(await reply(agent, 'code=student1&state=wrong')).toBe('/signin?problem=expired')
    expect((await agent.get('/api/me')).body.user).toBeNull()
    // A wrong reply takes nothing away from the right one, which counts once.
    expect(await reply(agent, `code=student1&state=${state}`)).toMatch(/^\/signin\?in=/)
    await post(agent, '/api/auth/signout')
    expect(await reply(agent, `code=student1&state=${state}`)).toBe('/signin?problem=expired')
    expect((await agent.get('/api/me')).body.user).toBeNull()
  })

  it('refuses a reply made for another sign-in, and an email Google did not check', async () => {
    for (const bad of [{ nonce: 'other' }, { emailVerified: false }]) {
      const agent = request.agent(testApp({ google: fakeGoogle(bad) }))
      const state = stateOf(await start(agent, agree))
      expect((await agent.get(`/api/auth/google/callback?code=student3&state=${state}`)).headers.location).toBe('/signin?problem=google')
    }
    expect(await User.findOne({ email: 'student3@example.test' })).toBeNull()
  })

  it('changes the session number at sign-in, and ends it at sign-out', async () => {
    const app = testApp()
    const agent = request.agent(app)
    const res = await start(agent, agree)
    const before = res.headers['set-cookie'][0]
    const back = await agent.get(`/api/auth/google/callback?code=student1&state=${stateOf(res)}`)
    expect(back.headers['set-cookie'][0].split(';')[0]).not.toBe(before.split(';')[0])
    expect(back.headers['set-cookie'][0]).toMatch(/HttpOnly; SameSite=Lax/)
    await post(agent, '/api/auth/signout')
    expect((await agent.get('/api/me')).body.user).toBeNull()
  })

  it('opens staff pages only for an email on the list', async () => {
    const agent = request.agent(testApp())
    const state = stateOf(await start(agent, { staff: true }))
    expect((await agent.get(`/api/auth/google/callback?code=student1&state=${state}`)).headers.location).toBe('/staff/signin?problem=not_staff')
    expect((await agent.get('/api/me')).body.staff).toBeNull()
  })

  it('knows a staff email with capital letters, on every page after signing in', async () => {
    const agent = request.agent(testApp({ google: fakeGoogle({ sub: 'google:capital', email: 'Admin@Example.Test' }) }))
    const state = stateOf(await start(agent, { staff: true }))
    expect((await agent.get(`/api/auth/google/callback?code=x&state=${state}`)).headers.location).toBe('/staff')
    expect((await agent.get('/api/staff/pgs')).status).toBe(200)
  })

  it('asks the real Google for the least it can', () => {
    const google = createGoogle(testEnv({ GOOGLE_CLIENT_ID: 'test-id', GOOGLE_CLIENT_SECRET: 'test-secret' }))
    const { searchParams: q } = new URL(google.authUrl({ state: 's', nonce: 'n', challenge: 'c' }))
    expect(Object.fromEntries(q)).toMatchObject({
      client_id: 'test-id', scope: 'openid email profile', state: 's', nonce: 'n', code_challenge: 'c', code_challenge_method: 'S256',
      redirect_uri: `${ORIGIN}/api/auth/google/callback`,
    })
  })
})

describe('"Sign in", for someone who has a record', () => {
  it('signs in an account that has agreed, and leaves what it agreed to as it was', async () => {
    const { id } = await addUser('back1', LONG_AGO)
    const agent = request.agent(testApp())
    expect(await through(agent, 'back1', { ...known, returnTo: '/me/rent?month=2026-12' })).toBe(arrive('/me/rent?month=2026-12'))
    expect(await whoIs(agent)).toMatchObject({ name: 'Test Back 1' })
    // The name and the email follow Google.
    expect(await userOf('back1')).toMatchObject({ _id: new mongoose.Types.ObjectId(id), name: 'Test Back 1', email: 'back1@example.test', ...LONG_AGO })
  })

  it('creates nothing for somebody new, and opens the first step with the way back', async () => {
    const before = await User.countDocuments()
    const agent = request.agent(testApp())
    expect(await through(agent, 'nobody1', { ...known, returnTo: '/pgs/new?x=1&y=2' })).toBe(`/signin?problem=no_record&next=${encodeURIComponent('/pgs/new?x=1&y=2')}`)
    expect(await through(agent, 'nobody1', known)).toBe('/signin?problem=no_record')
    expect(await whoIs(agent)).toBeNull()
    expect(await User.countDocuments()).toBe(before)
  })

  it.each(ELSEWHERE)('never keeps the way back to %s', async (returnTo) => {
    expect(await through(request.agent(testApp()), 'nobody1', { ...known, returnTo })).toBe('/signin?problem=no_record')
    if (!await userOf('safe1')) await addUser('safe1', LONG_AGO)
    expect(await through(request.agent(testApp()), 'safe1', { ...known, returnTo })).toBe(arrive('/me'))
  })

  it('takes a staff account that never agreed for no record, and changes nothing about it', async () => {
    const app = testApp()
    const staff = request.agent(app)
    expect(await through(staff, 'reviewer2', { staff: true })).toBe('/staff')
    const before = await userOf('reviewer2')
    expect(await through(staff, 'reviewer2', known)).toBe('/signin?problem=no_record')
    expect(await whoIs(staff)).toBeNull()
    expect(await userOf('reviewer2')).toEqual(before)
    // They stay signed in as staff.
    expect((await staff.get('/api/me')).body.staff).toMatchObject({ role: 'reviewer' })
  })

  it('keeps a blocked account out, whichever way it comes', async () => {
    await addUser('blocked1', { ...LONG_AGO, status: 'blocked' })
    await addUser('blocked2', { status: 'blocked' })
    for (const [user, intent, page] of [['blocked1', known, 'blocked'], ['blocked1', agree, 'blocked'], ['blocked2', agree, 'blocked'], ['blocked2', known, 'no_record']]) {
      const agent = request.agent(testApp())
      expect([user, intent, await through(agent, user, intent)]).toEqual([user, intent, `/signin?problem=${page}`])
      expect(await whoIs(agent)).toBeNull()
    }
    expect(await userOf('blocked1')).toMatchObject({ ...LONG_AGO, status: 'blocked' })
    expect(await userOf('blocked2')).not.toHaveProperty('consentAt')
  })

  it('gives a new session number, and keeps the old one useless', async () => {
    await addUser('back2', LONG_AGO)
    const agent = request.agent(testApp())
    const res = await start(agent, known)
    const back = await agent.get(`/api/auth/google/callback?code=back2&state=${stateOf(res)}`)
    const [before, after] = [res, back].map((r) => r.headers['set-cookie'][0].split(';')[0])
    expect(after).not.toBe(before)
    expect((await request(testApp()).get('/api/me').set('Cookie', before)).body.user).toBeNull()
  })

  it('refuses a reply made for another sign-in, an email Google did not check, a forged state and another site', async () => {
    await addUser('back3', LONG_AGO)
    for (const bad of [{ nonce: 'other' }, { emailVerified: false }]) {
      const agent = request.agent(testApp({ google: fakeGoogle(bad) }))
      expect(await through(agent, 'back3', { ...known, returnTo: '/me' })).toBe('/signin?problem=google&next=%2Fme')
      expect(await whoIs(agent)).toBeNull()
    }
    const agent = request.agent(testApp())
    await start(agent, known)
    expect((await agent.get('/api/auth/google/callback?code=back3&state=wrong')).headers.location).toBe('/signin?problem=expired')
    expect((await agent.post('/api/auth/google/start').set('Origin', 'https://evil.example').send(known)).status).toBe(403)
    expect((await userOf('back3')).name).toBe('Test Old Name')
  })

  it('keeps the way back when somebody closes the Google page', async () => {
    const agent = request.agent(testApp())
    const state = stateOf(await start(agent, { ...known, returnTo: '/me' }))
    expect((await agent.get(`/api/auth/google/callback?error=access_denied&state=${state}`)).headers.location).toBe('/signin?problem=cancelled&next=%2Fme')
  })

  it('writes no email, name, number or token into the log', async () => {
    let log = ''
    const logger = createLogger(new Writable({ write(chunk, _, done) { log += chunk; done() } }))
    await addUser('back4', LONG_AGO)
    const agent = request.agent(testApp({ logger }))
    const state = stateOf(await start(agent, known))
    await agent.get(`/api/auth/google/callback?code=back4&state=${state}`)
    await through(agent, 'nobody4', known)
    expect(log).toContain('/api/auth/google/callback')
    expect(log).not.toMatch(/example\.test|Test |back4|nobody4|google:|amanat\.sid/)
    expect(log).not.toContain(state)
  })
})

describe('nothing on the way feels broken', () => {
  // The stand-in for Google remembers what it was asked, and gives each window its own number back.
  const windows = () => {
    const asked = []
    return { asked, authUrl: (q) => { asked.push(q); return `https://google.example.test/?state=${q.state}` }, exchange: async ({ code }) => { const [who, i] = code.split('-'); return { sub: `google:${who}`, email: `${who}@example.test`, emailVerified: true, name: 'Test Window', nonce: asked[i].nonce } } }
  }
  const back = async (agent, who, i, state) => (await agent.get(`/api/auth/google/callback?code=${who}-${i}&state=${state}`)).headers.location

  it('lets somebody finish in either of two windows', async () => {
    await addUser('two1', LONG_AGO)
    for (const first of [0, 1]) {
      const agent = request.agent(testApp({ google: windows() }))
      const states = [stateOf(await start(agent, { ...known, returnTo: '/me/rent' })), stateOf(await start(agent, known))]
      expect(await back(agent, 'two1', first, states[first])).toBe(arrive(first ? '/me' : '/me/rent'))
      // The other window is late. This person is in already, so nothing went wrong.
      expect(await back(agent, 'two1', 1 - first, states[1 - first])).toBe('/me')
      expect(await whoIs(agent)).not.toBeNull()
    }
  })

  it('remembers the last few windows, not every one that was ever opened', async () => {
    await addUser('many1', LONG_AGO)
    const agent = request.agent(testApp({ google: windows() }))
    const states = []
    for (let i = 0; i <= RULES.signInWindows; i++) states.push(stateOf(await start(agent, known)))
    expect(await back(agent, 'many1', 0, states[0])).toBe('/signin?problem=expired')
    expect(await back(agent, 'many1', 1, states[1])).toBe(arrive('/me'))
  })

  it('asks Google to go straight on with the same account, only for somebody who was just there', async () => {
    const google = windows()
    const agent = request.agent(testApp({ google }))
    const res = await agent.get(`/api/auth/google/callback?code=fresh1-0&state=${stateOf(await start(agent, known))}`)
    expect(res.headers.location).toBe('/signin?problem=no_record')
    // Which account it was stays in their own browser for a few minutes. We save nothing.
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('amanat.same='))
    expect(cookie).toMatch(/Max-Age=600; Path=\/api\/auth; .*HttpOnly; SameSite=Lax/)
    expect(JSON.stringify(await mongoose.connection.db.collection('sessions').find().toArray())).not.toContain('google:fresh1')

    // A damaged one is as good as none.
    const other = windows()
    const broken = await request(testApp({ google: other })).post('/api/auth/google/start').set({ Origin: ORIGIN, Cookie: 'amanat.same=%E0%A4%A' }).send({ ...agree, same: true })
    expect([broken.status, other.asked[0].same]).toEqual([200, undefined])

    await start(agent, agree)
    expect(google.asked[1].same).toBeUndefined()
    const state = stateOf(await start(agent, { ...agree, same: true }))
    expect(google.asked[2].same).toBe('google:fresh1')
    const done = await agent.get(`/api/auth/google/callback?code=fresh1-2&state=${state}`)
    expect(done.headers.location).toBe(arrive('/me/start', 'new'))
    expect(done.headers['set-cookie'].find((c) => c.startsWith('amanat.same='))).toMatch(/amanat\.same=;/)
  })

  it('opens the form for somebody new, unless they were on their way to another page', async () => {
    expect(await through(request.agent(testApp()), 'fresh2', { ...agree, returnTo: '/me' })).toBe(arrive('/me/start', 'new'))
    expect(await through(request.agent(testApp()), 'fresh3', { ...agree, returnTo: '/pgs/new' })).toBe(arrive('/pgs/new', 'new'))
  })

  it('tells the real Google which account, instead of asking again', () => {
    const google = createGoogle(testEnv({ GOOGLE_CLIENT_ID: 'test-id', GOOGLE_CLIENT_SECRET: 'test-secret' }))
    const ask = (more) => new URL(google.authUrl({ state: 's', nonce: 'n', challenge: 'c', ...more })).searchParams
    expect([ask().get('prompt'), ask().get('login_hint')]).toEqual(['select_account', null])
    expect([ask({ same: '123' }).get('prompt'), ask({ same: '123' }).get('login_hint')]).toEqual([null, '123'])
  })
})

describe('a fault on the way back from Google', () => {
  const kinds = [[{ ...known, returnTo: '/me' }, '/signin?problem=google&next=%2Fme'], [{ ...agree, returnTo: '/me' }, '/signin?problem=google&next=%2Fme'], [{ staff: true }, '/staff/signin?problem=google']]

  it.each(kinds)('of the database opens the sign-in again, and writes nothing private down: %j', async (intent, page) => {
    let log = ''
    const logger = createLogger(new Writable({ write(chunk, _, done) { log += chunk; done() } }))
    const agent = request.agent(testApp({ logger }))
    const state = stateOf(await start(agent, intent))
    vi.spyOn(User, 'findOneAndUpdate').mockRejectedValueOnce(new Error('E11000 dup key: { email: "admin@example.test" } from +919000000001'))
    const res = await agent.get(`/api/auth/google/callback?code=admin&state=${state}`)
    expect([res.status, res.headers.location]).toEqual([302, page])
    expect((await agent.get('/api/me')).body).toMatchObject({ user: null, staff: null })
    // We still hear about it.
    expect(log).toContain('"level":50')
    expect(log).not.toMatch(/example\.test|9000000001|google:|amanat\.sid/)
    expect(log).not.toContain(state)
  })

  it.each(kinds)('of too many requests does the same: %j', async (intent, page) => {
    const agent = request.agent(testApp({ limits: { ...RULES.limits, signin: { windowMs: 60_000, limit: 1 } } }))
    const state = stateOf(await start(agent, intent))
    const res = await agent.get(`/api/auth/google/callback?code=admin&state=${state}`)
    expect([res.status, res.headers.location]).toEqual([302, page])
    // Our own code still hears the true reason.
    expect((await start(agent, intent)).body.error.code).toBe('too_many')
  })

  it('before we even know who asks does the same', async () => {
    const store = new session.MemoryStore()
    const agent = request.agent(testApp({ store }))
    const state = stateOf(await start(agent, known))
    store.get = (id, done) => done(new Error('The database is away'))
    const res = await agent.get(`/api/auth/google/callback?code=student1&state=${state}`)
    expect([res.status, res.headers.location]).toEqual([302, '/signin?problem=google'])
  })
})

it('keeps the cookie of the sign-in on the live site, behind a proxy that speaks https', async () => {
  const env = { NODE_ENV: 'production', APP_URL: 'https://amanat.example', TRUST_PROXY: '1', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', S3_BUCKET: 'x', S3_ENDPOINT: 'https://files.example.test', S3_ACCESS_KEY_ID: 'x', S3_SECRET_ACCESS_KEY: 'x', EMAIL_API_KEY: 'x', EMAIL_FROM: 'x', BACKUP_KEY: 'b'.repeat(32), ALLOW_DEV_SIGNIN: 'false' }
  const res = await request(testApp({ env })).post('/api/auth/google/start').set({ Origin: env.APP_URL, 'X-Forwarded-Proto': 'https' }).send(known)
  expect(res.headers['set-cookie']?.[0]).toMatch(/^amanat\.sid=.+; Secure/)
})

describe('what somebody agreed to', () => {
  it('is written once, and a second round through the steps does not change it', async () => {
    await addUser('again1', LONG_AGO)
    expect(await through(request.agent(testApp()), 'again1', agree)).toBe(arrive('/me'))
    expect(await userOf('again1')).toMatchObject({ ...LONG_AGO, name: 'Test Again 1', email: 'again1@example.test' })
  })

  it('is not touched by the staff sign-in', async () => {
    await addUser('admin', LONG_AGO)
    expect(await through(request.agent(testApp()), 'admin', { staff: true })).toBe('/staff')
    expect(await userOf('admin')).toMatchObject({ ...LONG_AGO, role: 'admin' })
  })

  it('is added to a staff account when they give both answers, with the text of today', async () => {
    const agent = request.agent(testApp())
    await through(agent, 'reviewer', { staff: true })
    expect(await userOf('reviewer')).not.toHaveProperty('consentAt')
    expect(await through(agent, 'reviewer', agree)).toBe(arrive('/me/start', 'new'))
    expect(await userOf('reviewer')).toMatchObject({ role: 'reviewer', consentVersion: RULES.consentVersion, consentAt: expect.any(Date), adultConfirmedAt: expect.any(Date) })
  })

  it('belongs to a new text, which a lawyer still has to approve', () => {
    expect(RULES.consentVersion).not.toBe('2026-12-draft')
    expect(RULES.consentVersion).toMatch(/draft/)
  })

  it('gives one account and one date when the same person signs in for the first time in several windows at once', async () => {
    const app = testApp()
    const pages = await Promise.all(Array.from({ length: 6 }, async () => {
      const { body, status } = await post(request.agent(app), '/api/auth/dev', { user: 'student777', ...agree })
      return [status, body.url]
    }))
    expect(pages.map(([status]) => status)).toEqual(Array(6).fill(200))
    expect(await User.countDocuments({ googleId: 'dev:student777' })).toBe(1)
  })
})

describe('the developer sign-in', () => {
  it('knows the same three kinds', async () => {
    const app = testApp()
    const dev = async (body) => (await post(request.agent(app), '/api/auth/dev', { user: 'student801', ...body })).body.url
    expect(await dev(known)).toBe('/signin?problem=no_record')
    expect(await dev(agree)).toBe(arrive('/me/start', 'new'))
    expect(await dev({ ...known, returnTo: '/me' })).toBe(arrive('/me'))
    expect((await post(request.agent(app), '/api/auth/dev', { user: 'student801', ...known, ...agree })).status).toBe(400)
  })

  it('works in development when it is switched on', async () => {
    const agent = await signIn(testApp(), 'student1')
    expect((await agent.get('/api/me')).body).toMatchObject({ user: { name: 'Test Student 1' }, devSignIn: true })
  })

  it.each([
    ['on the live site', { NODE_ENV: 'production', APP_URL: 'https://amanat.example', TRUST_PROXY: '1', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', S3_BUCKET: 'x', S3_ENDPOINT: 'https://files.example.test', S3_ACCESS_KEY_ID: 'x', S3_SECRET_ACCESS_KEY: 'x', EMAIL_API_KEY: 'x', EMAIL_FROM: 'x', BACKUP_KEY: 'b'.repeat(32), ALLOW_DEV_SIGNIN: 'false' }],
    ['in development when it is off', { NODE_ENV: 'development', ALLOW_DEV_SIGNIN: 'false' }],
  ])('does not exist %s', async (_, env) => {
    const app = testApp({ env })
    const res = await request(app).post('/api/auth/dev').set('Origin', env.APP_URL ?? ORIGIN).send({ user: 'admin', staff: true })
    expect(res.status).toBe(404)
    expect((await request(app).get('/api/me')).body.devSignIn).toBe(false)
  })
})
