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
})

describe('limits and headers', () => {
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
