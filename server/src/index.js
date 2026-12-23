import mongoose from 'mongoose'
import { createApp } from './app.js'
import { builtClient } from './client.js'
import { loadEnv } from './config/env.js'
import { createLogger } from './middleware/logger.js'
import { startChores } from './services/chores.js'
import { createEmail } from './services/email.js'
import { createFiles } from './services/store.js'

let env
try {
  env = loadEnv(process.env)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}

const logger = createLogger()
await mongoose.connect(env.MONGODB_URI)
const files = createFiles(env)
startChores({ env, files, logger, email: createEmail(env), now: Date.now })
const server = createApp({ env, logger, files, client: builtClient() }).listen(env.PORT, () => logger.info(`Amanat is running at ${env.APP_URL}`))

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => mongoose.disconnect()))
}
