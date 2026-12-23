import { pino } from 'pino'
import { pinoHttp } from 'pino-http'

// Database errors quote the value that failed, which can be a phone number, an email or a payment ID.
export const scrub = (text = '') => text
  .replace(/(["'])(?:(?!\1).)*\1/g, '[value]')
  .replace(/[\w.+-]+@[\w.-]+/g, '[email]')
  .replace(/\+?\d[\d\s-]{5,}\d/g, '[number]')

const serializers = {
  // The query string is left out: it can hold sign-in codes and file links.
  req: (req) => ({ id: req.id, method: req.method, path: req.originalUrl.split('?')[0] }),
  res: (res) => ({ status: res.statusCode }),
  err: (err) => ({
    type: err.name,
    code: err.code,
    message: scrub(err.message),
    at: (err.stack ?? '').split('\n').filter((line) => line.startsWith('    at ')).slice(0, 8),
  }),
}

export const createLogger = (env, stream) =>
  pino({ level: env.NODE_ENV === 'test' && !stream ? 'silent' : 'info', serializers }, stream)

// The serializers above replace the ones built in to pino-http, which would log cookies.
export const requestLog = (logger) => pinoHttp({ logger, serializers, wrapSerializers: false, quietReqLogger: true })
