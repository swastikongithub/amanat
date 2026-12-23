import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { afterAll, beforeAll, inject } from 'vitest'
import { createApp } from '../src/app.js'
import { loadEnv } from '../src/config/env.js'

export const ORIGIN = 'http://localhost:5173'

export const testEnv = (extra) => loadEnv({
  NODE_ENV: 'test',
  APP_URL: ORIGIN,
  MONGODB_URI: 'mongodb://localhost/unused',
  SESSION_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
  ADMIN_EMAILS: 'admin@example.test',
  REVIEWER_EMAILS: 'reviewer@example.test, reviewer2@example.test',
  ...extra,
})

export const testApp = ({ env, ...options } = {}) => createApp({ env: testEnv(env), ...options })

// Each test file gets a database of its own, so files can run side by side.
export function useDb() {
  beforeAll(async () => {
    await mongoose.connect(inject('mongoUri'), { dbName: `test-${randomUUID()}` })
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
  })
  afterAll(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
}
