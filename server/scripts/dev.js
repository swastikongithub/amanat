// npm run dev: the whole site on this computer, with a local database.
// As it is: the real PGs, and sign-in with Google. With PUBLIC_RATINGS=true: test PGs, made-up records and test users. See lists.js.
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { createServer } from 'vite'
import { fillList, listOf } from './lists.js'
import { startLocalDb } from './localDb.js'
import { createApp } from '../src/app.js'
import { loadEnv } from '../src/config/env.js'
import { createLogger } from '../src/middleware/logger.js'
import { startChores } from '../src/services/chores.js'
import { createEmail } from '../src/services/email.js'
import { createFiles } from '../src/services/store.js'

const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url))
if (existsSync(root('.env'))) process.loadEnvFile(root('.env'))
const list = listOf(process.env.PUBLIC_RATINGS === 'true')
mkdirSync(root(`.local/${list.db}`), { recursive: true })

// Kept in a file, so that people stay signed in when the server restarts.
const secretFile = root('.local/session-secret')
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(48).toString('base64url'))

const db = await startLocalDb(list.db)
const env = loadEnv({
  APP_URL: 'http://localhost:5173',
  SESSION_SECRET: readFileSync(secretFile, 'utf8'),
  // A line left blank in .env means "not set", so it does not wipe out the ones above.
  ...Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')),
  NODE_ENV: 'development',
  // The test users of the staff work beside the addresses in .env.
  ...(list.test && { ADMIN_EMAILS: `${process.env.ADMIN_EMAILS ?? ''},admin@example.test`, REVIEWER_EMAILS: `${process.env.REVIEWER_EMAILS ?? ''},reviewer@example.test,reviewer2@example.test` }),
  ALLOW_DEV_SIGNIN: String(list.test),
  MONGODB_URI: db.getUri(list.name),
})
await mongoose.connect(env.MONGODB_URI)
await fillList(list, env.MONGODB_URI)

const vite = await createServer({ root: root('client'), configFile: root('client/vite.config.js'), server: { middlewareMode: true }, appType: 'spa' })
const client = Object.assign((req, res, next) => vite.middlewares(req, res, next), { isVite: true })
const logger = createLogger()
const files = createFiles(env, list.uploads)
startChores({ env, files, logger, email: createEmail(env), now: Date.now })
// Another device needs the number of this computer on the Wi-Fi.
const others = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => `\n  On a phone on the same Wi-Fi: http://${a.address}:${env.PORT} (${list.test ? 'sign in with a test user, ' : ''}Google works only on this computer)`)
const server = createApp({ env, client, logger, files }).listen(env.PORT, () => console.log(`\n  Amanat is open at ${env.APP_URL}, with ${list.test ? 'test PGs and made-up records' : 'the real PGs'}\n  Staff pages: ${env.APP_URL}/staff/signin${others.join('')}\n  Press Ctrl+C to stop.\n`))

const stop = async () => {
  server.close()
  await vite.close()
  await mongoose.disconnect()
  await db.stop({ doCleanup: false })
  process.exit(0)
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
