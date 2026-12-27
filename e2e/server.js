// The built site with an empty database of its own, for the browser tests. Playwright starts and stops it.
import { fileURLToPath } from 'node:url'
import express from 'express'
import mongoose from 'mongoose'
import { startLocalDb } from '../server/scripts/localDb.js'
import { seedRecords } from '../server/scripts/records.js'
import { seedPgs } from '../server/scripts/seed.js'
import { createApp } from '../server/src/app.js'
import { builtClient } from '../server/src/client.js'
import { loadEnv } from '../server/src/config/env.js'
import { RULES } from '../server/src/config/rules.js'
import { localStore } from '../server/src/services/store.js'

const db = await startLocalDb()
const env = loadEnv({
  NODE_ENV: 'development',
  ALLOW_DEV_SIGNIN: 'true',
  PUBLIC_RATINGS: process.env.PUBLIC_RATINGS,
  PORT: process.env.PORT,
  APP_URL: `http://localhost:${process.env.PORT}`,
  MONGODB_URI: db.getUri('e2e'),
  SESSION_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
  ADMIN_EMAILS: 'admin@example.test',
  REVIEWER_EMAILS: 'reviewer@example.test,reviewer2@example.test',
})
await mongoose.connect(env.MONGODB_URI)
await seedPgs(env.MONGODB_URI)
if (env.PUBLIC_RATINGS) await seedRecords()
// Every test comes from one address, so the limits are higher here.
const limits = Object.fromEntries(Object.entries(RULES.limits).map(([name, rule]) => [name, { ...rule, limit: 100_000 }]))
// Stands in for the program that reads photos: it reads the same words on every one.
const reader = { read: async () => 'Test PG 1. Paid ₹38,000 on 3 March 2025. Aadhaar 0000 1111 2222' }
// Stands in for Google: a page to choose an account on, or straight on when it is told which one. A code is the account and the number it was asked with.
const google = {
  authUrl: ({ state, nonce, same }) => `/test-google?${new URLSearchParams({ state, nonce, ...(same && { same }) })}`,
  exchange: async ({ code }) => { const [who, nonce] = code.split('.'); return { sub: `g:${who}`, email: `${who}@example.test`, emailVerified: true, name: `${who[0].toUpperCase()}${who.slice(1)} Test`, nonce } },
}
const site = express()
site.get('/test-google', ({ query: { state, nonce, same } }, res) => {
  const back = (who) => `/api/auth/google/callback?${new URLSearchParams({ state, code: `${who}.${nonce}` })}`
  if (same) return res.redirect(back(same.slice(2)))
  const who = ['anna', 'bilal', 'chitra', 'divya', 'esha'].map((name) => `<p><a href="${back(name).replaceAll('&', '&amp;')}">${name}</a></p>`)
  res.set('Cache-Control', 'no-store').send(`<!doctype html><title>Test Google</title><h1>Choose an account</h1>${who.join('')}`)
})
site.use(createApp({ env, limits, reader, google, files: localStore(fileURLToPath(new URL(`../.local/e2e-uploads/${env.PORT}`, import.meta.url))), client: builtClient() }))
site.listen(env.PORT)
