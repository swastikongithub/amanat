import { ZodError } from 'zod'

// `code` is what the site turns into words. `details` must be safe for anyone to read.
export class HttpError extends Error {
  constructor(status, code, details) {
    super(code)
    Object.assign(this, { status, code, details })
  }
}

export const notFound = () => new HttpError(404, 'not_found')

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)
  if (err instanceof ZodError) {
    const fields = err.issues.map((i) => ({ field: i.path.join('.') || i.keys?.join(', '), problem: i.code }))
    return res.status(400).json({ error: { code: 'invalid', fields } })
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, ...err.details } })
  // Express marks its own errors: broken JSON, a body that is too large, an address it cannot read.
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: { code: err.status === 413 ? 'too_large' : 'invalid' } })
  req.log.error({ err }, 'request failed')
  res.status(500).json({ error: { code: 'server' } })
}
