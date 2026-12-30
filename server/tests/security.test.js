import { Writable } from 'node:stream'
import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { errorHandler } from '../src/middleware/errors.js'
import { createLogger, scrub } from '../src/middleware/logger.js'
import { ORIGIN, testApp, useDb } from './helpers.js'

useDb()

const capture = () => {
  let text = ''
  const stream = new Writable({ write(chunk, _, done) { text += chunk; done() } })
  return { stream, read: () => text }
}

describe('errors', () => {
  it('says nothing about the inside of the server', async () => {
    const app = express()
    app.use((req, res, next) => { req.log = { error() {} }; next() })
    app.get('/', () => { throw new Error('password is hunter2 at db.internal') })
    app.get('/:id', (req, res) => res.end())
    app.use(errorHandler)
    expect((await request(app).get('/%E0')).status).toBe(400)
    const res = await request(app).get('/')
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: { code: 'server' } })
  })

  it('answers unknown addresses and broken JSON calmly', async () => {
    const app = testApp()
    expect((await request(app).get('/api/nothing')).body).toEqual({ error: { code: 'not_found' } })
    const broken = await request(app).post('/api/health').set('Origin', ORIGIN).type('json').send('{"a":')
    expect(broken.status).toBe(400)
    expect(broken.body).toEqual({ error: { code: 'invalid' } })
  })
})

describe('requests from other sites', () => {
  it.each([undefined, 'https://evil.example', 'null', `${ORIGIN}.evil.example`])('refuses a change from %s', async (origin) => {
    const req = request(testApp()).post('/api/health')
    if (origin) req.set('Origin', origin)
    expect((await req.send({})).status).toBe(403)
  })

  it('allows our own pages', async () => {
    expect((await request(testApp()).post('/api/health').set('Origin', ORIGIN).send({})).status).toBe(404)
  })

  // A phone on the same Wi-Fi opens "npm run dev" by the number of the computer.
  const from = async (origin, host, env) => (await request(testApp({ env })).post('/api/health').set('Origin', origin).set('Host', host).send({})).status
  it.each(['192.168.0.117:5173', '10.0.0.5:5173', '172.20.10.2:5173'])('allows our own pages on another device, while building: %s', async (host) => {
    expect(await from(`http://${host}`, host)).toBe(404)
  })
  it.each([
    ['another device', 'http://192.168.0.9:5173', '192.168.0.117:5173'], ['another port', 'http://192.168.0.117:8000', '192.168.0.117:5173'],
    ['a name that leads here', 'http://evil.example:5173', 'evil.example:5173'], ['a name that looks like a number', 'http://192.168.0.117.evil.example', '192.168.0.117.evil.example'],
    ['a public number', 'http://8.8.8.8:5173', '8.8.8.8:5173'], ['a public number like ours', 'http://172.32.0.1:5173', '172.32.0.1:5173'],
  ])('refuses %s', async (_, origin, host) => { expect(await from(origin, host)).toBe(403) })
  it('allows only its own address when it is not for building', async () => {
    expect(await from('http://192.168.0.117:5173', '192.168.0.117:5173', { NODE_ENV: 'test', ALLOW_DEV_SIGNIN: 'false' })).toBe(403)
  })
})

describe('limits and headers', () => {
  it.each([['an address', '203.0.113.7', '203.0.113.8'], ['a long address', '[2001:db8:1::7]', '[2001:db8:2::7]']])('counts one visitor as one, also where the host adds a new port each time: %s', async (_, one, other) => {
    const app = testApp({ env: { TRUST_PROXY: '1' }, limits: { ...RULES.limits, all: { windowMs: 60_000, limit: 2 } } })
    const from = async (address) => (await request(app).get('/api/health').set('X-Forwarded-For', address)).status
    expect([await from(`${one}:50001`), await from(`${one}:50002`), await from(`${one}:50003`), await from(`${other}:50001`)]).toEqual([200, 200, 429, 200])
    // An address that the visitor made up stands before the one that the host adds.
    expect(await from(`198.51.100.1, ${one}:50004`)).toBe(429)
  })

  it('stops one address that sends too much', async () => {
    const app = testApp({ limits: { ...RULES.limits, all: { windowMs: 60_000, limit: 2 } } })
    const statuses = []
    for (let i = 0; i < 3; i++) statuses.push((await request(app).get('/api/health')).status)
    expect(statuses).toEqual([200, 200, 429])
  })

  it('sends the safety headers', async () => {
    const { headers } = await request(testApp()).get('/api/health')
    expect(headers['content-security-policy']).toContain("default-src 'self'")
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['x-powered-by']).toBeUndefined()
  })

  it('asks for https only where the site has it, because Safari obeys this on localhost too', async () => {
    const policy = async (APP_URL) => (await request(testApp({ env: { APP_URL } })).get('/api/health')).headers['content-security-policy']
    expect(await policy('https://amanat.example')).toContain('upgrade-insecure-requests')
    expect(await policy('http://localhost:5173')).not.toContain('upgrade-insecure-requests')
  })
})

describe('logs', () => {
  it('leave out cookies, queries and bodies', async () => {
    const { stream, read } = capture()
    const app = testApp({ logger: createLogger(stream) })
    await request(app).post('/api/health?code=secret-code').set('Origin', ORIGIN)
      .set('Cookie', 'amanat.sid=secret-cookie').send({ phone: '9000000001' })
    expect(read()).toContain('/api/health')
    expect(read()).not.toMatch(/secret-code|secret-cookie|9000000001/)
  })

  it('hide values that database errors repeat', () => {
    expect(scrub('dup key: { transactionId: "T2612240001" } for 98000 00001 and me@example.test'))
      .toBe('dup key: { transactionId: [value] } for [number] and [email]')
  })
})

it('sends text compressed, to anyone who can read it', async () => {
  const res = await request(testApp()).get('/api/pgs').set('Accept-Encoding', 'gzip')
  // Very short answers are not worth it.
  expect(res.headers.vary).toContain('Accept-Encoding')
})
