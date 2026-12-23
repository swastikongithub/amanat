import express from 'express'
import { RULES } from './config/rules.js'
import { errorHandler, notFound } from './middleware/errors.js'
import { createLogger, requestLog } from './middleware/logger.js'
import { headers, limiter, sameOrigin } from './middleware/security.js'

export function createApp({ env, logger = createLogger(env), limits = RULES.limits, client }) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', env.TRUST_PROXY)
  app.use(headers({ isDev: env.NODE_ENV === 'development' && !!client?.isVite }))

  const api = express.Router()
  api.use(requestLog(logger), limiter(limits.all), sameOrigin(env.APP_URL), express.json({ limit: RULES.jsonLimit }))
  api.get('/health', (req, res) => res.json({ ok: true }))
  api.use((req, res, next) => next(notFound()))
  api.use(errorHandler)

  app.use('/api', api)
  if (client) app.use(client)
  return app
}
