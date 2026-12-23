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

// Another site can make a browser send our cookie, but it cannot fake the Origin header.
export const sameOrigin = (appUrl) => (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.get('origin') === appUrl) return next()
  next(new HttpError(403, 'wrong_origin'))
}

// shortcut: counts are kept in memory, so each server counts alone. Share them once there is more than one server.
export const limiter = (options) => rateLimit({
  ...options,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new HttpError(429, 'too_many')),
})
