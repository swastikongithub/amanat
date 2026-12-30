import compression from 'compression'
import express from 'express'
import { RULES } from './config/rules.js'
import { loadPeople } from './middleware/access.js'
import { errorHandler, notFound } from './middleware/errors.js'
import { createLogger, requestLog } from './middleware/logger.js'
import { headers, limiter, sameOrigin } from './middleware/security.js'
import { createStore, sessions } from './middleware/session.js'
import { CALLBACK, authRoutes, callbackFailed } from './routes/auth.js'
import { checkRoutes } from './routes/check.js'
import { fileRoutes } from './routes/files.js'
import { meRoutes } from './routes/me.js'
import { operatorRoutes } from './routes/operators.js'
import { ownerRoutes } from './routes/owner.js'
import { pgRoutes } from './routes/pgs.js'
import { reviewRoutes } from './routes/reviews.js'
import { adminRoutes } from './routes/staff.js'
import { stayRoutes } from './routes/stays.js'
import { suggestionRoutes } from './routes/suggestions.js'
import { createGoogle } from './services/google.js'
import { createReader } from './services/reader.js'
import { createFiles } from './services/store.js'

// Connect to the database first: sessions are kept there.
export function createApp({
  env, logger = createLogger(), limits = RULES.limits, now = Date.now,
  google = createGoogle(env), store = createStore(), files = createFiles(env), reader = createReader(env, logger), client,
}) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', env.TRUST_PROXY)
  // Text travels much smaller this way. Photos and PDF files are small already and are left alone.
  app.use(compression())
  app.use(headers({ isDev: env.NODE_ENV === 'development' && !!client?.isVite, https: env.APP_URL.startsWith('https:') }))

  const deps = { env, limits, now, google, files, reader }
  const api = express.Router()
  api.use(requestLog(logger), limiter(limits.all), sameOrigin(env), express.json({ limit: RULES.jsonLimit }))
  api.get('/health', (req, res) => res.json({ ok: true }))
  api.use(sessions(env, store), loadPeople(deps))
  api.use('/auth', authRoutes(deps))
  api.use(reviewRoutes(deps))
  api.use('/me', meRoutes(deps))
  api.use('/pgs', pgRoutes(deps))
  api.use('/operators', operatorRoutes(deps))
  api.use('/stays', stayRoutes(deps))
  api.use('/owner', ownerRoutes(deps))
  api.use('/files', fileRoutes(deps))
  api.use('/suggestions', suggestionRoutes(deps))
  api.use('/staff/check', checkRoutes(deps))
  api.use('/staff', adminRoutes(deps))
  api.use((req, res, next) => next(notFound()))
  api.use(`/auth${CALLBACK}`, callbackFailed(env))
  api.use(errorHandler)

  app.use('/api', api)
  if (client) app.use(client)
  return app
}
