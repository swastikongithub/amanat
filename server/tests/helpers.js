import mongoose from 'mongoose'
import { pino } from 'pino'
import request from 'supertest'
import { afterAll, beforeAll, expect, inject } from 'vitest'
import { createApp } from '../src/app.js'
import { loadEnv } from '../src/config/env.js'
import { createStore } from '../src/middleware/session.js'
import { Building } from '../src/models/Building.js'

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
  createApp({ env: testEnv(env), logger: pino({ level: 'silent' }), google: fakeGoogle(), store, files: memoryStore(), ...options })

export const post = (agent, path, body = {}) => agent.post(path).set('Origin', ORIGIN).send(body)

export async function signIn(app, user, { staff } = {}) {
  const agent = request.agent(app)
  const res = await post(agent, '/api/auth/dev', { user, ...(staff ? { staff } : { adult: true, consent: true }) })
  expect(res.status).toBe(200)
  return agent
}

export const cookieOf = (agent) =>
  agent.jar.getCookies({ domain: '127.0.0.1', path: '/api', secure: false, script: false }).toValueString()

// Each test worker has a database of its own, so files can run side by side. Every file starts with it empty.
export function useDb() {
  beforeAll(async () => {
    // One server that nobody needs after the run: no write has to wait for the disk.
    await mongoose.connect(inject('mongoUri'), { dbName: `test-${process.env.VITEST_POOL_ID}`, writeConcern: { w: 1, j: false } })
    const old = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray()
    await Promise.all(old.map(({ name }) => mongoose.connection.db.collection(name).deleteMany({})))
    store = createStore().setMaxListeners(0)
    await Promise.all([store.collectionP, ...Object.values(mongoose.models).map((m) => m.init())])
  }, 30_000)
  // The whole test database is thrown away at the end of the run.
  afterAll(() => mongoose.disconnect())
}

export const addPg = ({ name = 'Test PG 1', ...change } = {}) =>
  Building.create({ name, area: 'Law Gate', type: 'boys', status: 'confirmed', ...change })

// A 1 by 1 pixel picture.
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

export function memoryStore() {
  const kept = new Map()
  return {
    put: async (key, body) => { kept.set(key, Buffer.from(body)) },
    get: async (key) => kept.get(key) ?? Promise.reject(new Error('no such file')),
    remove: async (key) => { kept.delete(key) },
    keys: () => [...kept.keys()],
  }
}

export async function uploadFile(agent, stay, body, about) {
  const start = await post(agent, `/api/stays/${stay}/uploads`, { size: body.length, ...about })
  if (start.status !== 201) return start
  return agent.put(`/api/stays/${stay}/uploads/${start.body.id}?at=0`).set('Origin', ORIGIN).type('application/octet-stream').send(body)
}
