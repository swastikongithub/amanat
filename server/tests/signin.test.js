import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { User } from '../src/models/User.js'
import { createGoogle } from '../src/services/google.js'
import { ORIGIN, fakeGoogle, post, signIn, testApp, testEnv, useDb } from './helpers.js'

useDb()

const agree = { adult: true, consent: true }
const start = (agent, body) => post(agent, '/api/auth/google/start', body)
const stateOf = (res) => new URL(res.body.url).searchParams.get('state')

describe('signing in with Google', () => {
  it.each([{}, { adult: true }, { consent: true }, { adult: false, consent: true }])('needs both boxes: %j', async (body) => {
    expect((await start(request(testApp()), body)).status).toBe(400)
    expect(await User.countDocuments()).toBe(0)
  })

  it('creates one account, keeps the consent, and returns to the page they came from', async () => {
    const agent = request.agent(testApp())
    for (let i = 0; i < 2; i++) {
      const state = stateOf(await start(agent, { ...agree, returnTo: '/pgs/new?x=1#reviews' }))
      const back = await agent.get(`/api/auth/google/callback?code=student1&state=${state}`)
      expect(back.headers.location).toBe('/pgs/new?x=1#reviews')
    }
    const users = await User.find()
    expect(users).toHaveLength(1)
    expect(users[0]).toMatchObject({ email: 'student1@example.test', role: 'student', consentVersion: expect.any(String), consentAt: expect.any(Date), adultConfirmedAt: expect.any(Date) })
    const me = await agent.get('/api/me')
    expect(me.body.user).toMatchObject({ name: 'Test Student 1' })
    expect(JSON.stringify(me.body)).not.toContain('google')
  })

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)'])('never sends anyone to %s', async (returnTo) => {
    const agent = request.agent(testApp())
    const state = stateOf(await start(agent, { ...agree, returnTo }))
    expect((await agent.get(`/api/auth/google/callback?code=student1&state=${state}`)).headers.location).toBe('/pgs')
  })

  it('refuses a forged, reused or missing reply', async () => {
    const agent = request.agent(testApp())
    const state = stateOf(await start(agent, agree))
    const reply = async (who, query) => (await who.get(`/api/auth/google/callback?${query}`)).headers.location
    expect(await reply(request(testApp()), `code=student1&state=${state}`)).toBe('/signin?problem=expired')
    expect(await reply(agent, 'code=student1&state=wrong')).toBe('/signin?problem=expired')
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

describe('the developer sign-in', () => {
  it('works in development when it is switched on', async () => {
    const agent = await signIn(testApp(), 'student1')
    expect((await agent.get('/api/me')).body).toMatchObject({ user: { name: 'Test Student 1' }, devSignIn: true })
  })

  it.each([
    ['on the live site', { NODE_ENV: 'production', APP_URL: 'https://amanat.example', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', S3_BUCKET: 'x', S3_ENDPOINT: 'https://files.example.test', S3_ACCESS_KEY_ID: 'x', S3_SECRET_ACCESS_KEY: 'x', EMAIL_API_KEY: 'x', EMAIL_FROM: 'x', ALLOW_DEV_SIGNIN: 'false' }],
    ['in development when it is off', { NODE_ENV: 'development', ALLOW_DEV_SIGNIN: 'false' }],
  ])('does not exist %s', async (_, env) => {
    const app = testApp({ env })
    const res = await request(app).post('/api/auth/dev').set('Origin', env.APP_URL ?? ORIGIN).send({ user: 'admin', staff: true })
    expect(res.status).toBe(404)
    expect((await request(app).get('/api/me')).body.devSignIn).toBe(false)
  })
})
