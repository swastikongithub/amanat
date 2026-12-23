import { fileURLToPath } from 'node:url'
import express from 'express'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { loadEnv } from './config/env.js'
import { createLogger } from './middleware/logger.js'

let env
try {
  env = loadEnv(process.env)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}

const dist = fileURLToPath(new URL('../../client/dist', import.meta.url))
const client = express.Router()
client.use(express.static(dist, { index: false, maxAge: '1h' }))
client.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist, maxAge: 0 }))

const logger = createLogger(env)
await mongoose.connect(env.MONGODB_URI)
const server = createApp({ env, logger, client }).listen(env.PORT, () => logger.info(`Amanat is running at ${env.APP_URL}`))

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => mongoose.disconnect()))
}
