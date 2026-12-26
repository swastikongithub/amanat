// docker compose up: the built site with the database beside it, see compose.yaml. The same two lists as npm run dev, which never meet: see lists.js.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { fillList, listOf } from './lists.js'
import { createApp } from '../src/app.js'
import { builtClient } from '../src/client.js'
import { loadEnv } from '../src/config/env.js'
import { createLogger } from '../src/middleware/logger.js'
import { Building } from '../src/models/Building.js'
import { startChores } from '../src/services/chores.js'
import { createEmail } from '../src/services/email.js'
import { importPgs } from '../src/services/importPgs.js'
import { createFiles } from '../src/services/store.js'

const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url))
const list = listOf(process.env.PUBLIC_RATINGS === 'true')

// Kept with the files, so that people stay signed in when the container is made again.
const secretFile = root('.local/session-secret')
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(48).toString('base64url'), { mode: 0o600 })

const env = loadEnv({
  ...process.env,
  NODE_ENV: 'development',
  SESSION_SECRET: readFileSync(secretFile, 'utf8'),
  ...(list.test && { ADMIN_EMAILS: `${process.env.ADMIN_EMAILS ?? ''},admin@example.test`, REVIEWER_EMAILS: `${process.env.REVIEWER_EMAILS ?? ''},reviewer@example.test,reviewer2@example.test` }),
  ALLOW_DEV_SIGNIN: String(list.test),
  MONGODB_URI: `mongodb://${process.env.MONGODB_HOST}/${list.name}?replicaSet=amanat`,
})
await mongoose.connect(env.MONGODB_URI)
await fillList(list, env.MONGODB_URI)

// The real list comes only from a file on this computer, and only into an empty list.
const file = root('data/pgs.csv')
if (!list.test && existsSync(file) && !(await Building.exists({}))) {
  await importPgs({ csv: readFileSync(file, 'utf8'), confirm: true, staff: { user: { _id: new mongoose.Types.ObjectId() }, role: 'admin' }, now: Date.now })
}

const logger = createLogger()
const files = createFiles(env, list.uploads)
startChores({ env, files, logger, email: createEmail(env), now: Date.now })
const count = await Building.countDocuments()
const server = createApp({ env, client: builtClient(), logger, files }).listen(env.PORT, () => console.log(`\n  Amanat is open at ${env.APP_URL}, with ${list.test ? 'test PGs and made-up records' : `${count} PGs`}\n  Staff pages: ${env.APP_URL}/staff/signin\n`))

for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { server.close(() => mongoose.disconnect().then(() => process.exit(0))); server.closeIdleConnections() })
