import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { HttpError } from './errors.js'

export const headers = ({ isDev }) => helmet({
  // Vite's development page needs inline scripts. The built site does not.
  contentSecurityPolicy: isDev ? false : {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'blob:', 'data:'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
    },
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
})

// While building, a phone on the same Wi-Fi opens the site by the number of this computer. Only the numbers of a home network count:
// a name could belong to anyone, and be made to lead here.
const AT_HOME = /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d{1,3}){2,3}(:\d+)?$/
const onOwnDevice = (env, origin, host = '') => env.NODE_ENV === 'development' && AT_HOME.test(host) && origin === `http://${host}`

// Another site can make a browser send our cookie, but it cannot fake the Origin header.
export const sameOrigin = (env) => (req, res, next) => {
  const origin = req.get('origin')
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || origin === env.APP_URL || onOwnDevice(env, origin, req.get('host'))) return next()
  next(new HttpError(403, 'wrong_origin'))
}

// shortcut: counts are kept in memory, so each server counts alone. Share them once there is more than one server.
export const limiter = (options) => rateLimit({
  ...options,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new HttpError(429, 'too_many')),
})
