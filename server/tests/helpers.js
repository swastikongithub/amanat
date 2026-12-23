import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { pino } from 'pino'
import request from 'supertest'
import { afterAll, beforeAll, expect, inject } from 'vitest'
import { createApp } from '../src/app.js'
import { loadEnv } from '../src/config/env.js'
import { createStore } from '../src/middleware/session.js'

export const ORIGIN = 'http://localhost:5173'

export const testEnv = (extra) => loadEnv({
  NODE_ENV: 'development',
  ALLOW_DEV_SIGNIN: 'true',
  APP_URL: ORIGIN,
  MONGODB_URI: 'mongodb://localhost/unused',
  SESSION_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
  ADMIN_EMAILS: 'admin@example.test',
  REVIEWER_EMAILS: 'reviewer@example.test, reviewer2@example.test',
  ...extra,
})

// Stands in for Google. The "code" in the reply is the name of a test user.
export function fakeGoogle(change) {
  let asked
  return {
    authUrl: ({ state, nonce }) => { asked = nonce; return `https://google.example.test/?state=${state}` },
    exchange: async ({ code }) => ({
      sub: `google:${code}`, email: `${code}@example.test`, emailVerified: true, nonce: asked,
      name: code.replace(/^(\w)(\w*?)(\d)$/, (_, a, b, n) => `Test ${a.toUpperCase()}${b} ${n}`), ...change,
    }),
  }
}

let store
export const testApp = ({ env, ...options } = {}) =>
  createApp({ env: testEnv(env), logger: pino({ level: 'silent' }), google: fakeGoogle(), store, ...options })

export const post = (agent, path, body = {}) => agent.post(path).set('Origin', ORIGIN).send(body)

export async function signIn(app, user, { staff } = {}) {
  const agent = request.agent(app)
  const res = await post(agent, '/api/auth/dev', { user, ...(staff ? { staff } : { adult: true, consent: true }) })
  expect(res.status).toBe(200)
  return agent
}

export const cookieOf = (agent) =>
  agent.jar.getCookies({ domain: '127.0.0.1', path: '/api', secure: false, script: false }).toValueString()

// Each test file gets a database of its own, so files can run side by side.
export function useDb() {
  beforeAll(async () => {
    await mongoose.connect(inject('mongoUri'), { dbName: `test-${randomUUID()}` })
    store = createStore().setMaxListeners(0)
    await Promise.all([store.collectionP, ...Object.values(mongoose.models).map((m) => m.init())])
  })
  // The whole test database is thrown away at the end of the run.
  afterAll(() => mongoose.disconnect())
}
