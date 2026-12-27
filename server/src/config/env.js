import { z } from 'zod'

const flag = z.enum(['true', 'false']).default('false').transform((v) => v === 'true')
const emails = z.string().default('').transform((s) => s.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean))

const schema = z.object({
  // Anything that forgets to say where it runs gets the strictest rules.
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5173),
  APP_URL: z.url({ protocol: /^https?$/ }).transform((u) => new URL(u).origin),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  ADMIN_EMAILS: emails,
  REVIEWER_EMAILS: emails,
  ALLOW_DEV_SIGNIN: flag,
  PUBLIC_RATINGS: flag,
  READ_PAPERS: flag,
  S3_BUCKET: z.string().optional(),
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().default('auto'),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  EMAIL_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  BACKUP_KEY: z.string().min(32, 'must be at least 32 characters').optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
}).superRefine((env, ctx) => {
  const problem = (key, message) => ctx.addIssue({ code: 'custom', path: [key], message })
  if (env.ALLOW_DEV_SIGNIN && env.NODE_ENV !== 'development') problem('ALLOW_DEV_SIGNIN', 'works only with NODE_ENV=development')
  // Remove this line only when every gate in section 15 of PROJECT_BRIEF.md is met.
  if (env.PUBLIC_RATINGS && env.NODE_ENV !== 'development') problem('PUBLIC_RATINGS', 'must stay off until every gate in section 15 of the brief is met')
  // It is only for made-up papers, until students are told about it, a lawyer has read those words, and it has a server of its own.
  if (env.READ_PAPERS && env.NODE_ENV !== 'development') problem('READ_PAPERS', 'works only with NODE_ENV=development')
  if (env.NODE_ENV !== 'production') return
  // The live site may not keep private files on its own disk: most hosts wipe it.
  for (const key of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'S3_BUCKET', 'S3_ENDPOINT', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'EMAIL_API_KEY', 'EMAIL_FROM', 'BACKUP_KEY']) {
    if (!env[key]) problem(key, 'is missing')
  }
  if (!env.APP_URL.startsWith('https://')) problem('APP_URL', 'must start with https:// on the live site')
  // Our server itself speaks plain http. Without this it does not know that the visitor came by https, and never sends the cookie.
  if (!env.TRUST_PROXY) problem('TRUST_PROXY', 'must be 1 or more on the live site: how many proxies stand in front of the server, for most hosts 1. With 0, nobody can sign in')
})

export function loadEnv(source) {
  // A line left blank in .env means "not set".
  const filled = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''))
  const result = schema.safeParse(filled)
  if (result.success) return Object.freeze(result.data)
  // Name the setting, never its value: this text goes to the logs.
  const lines = result.error.issues.map((i) => `- ${i.path[0]}: ${filled[i.path[0]] === undefined && i.code === 'invalid_type' ? 'is missing' : i.message}`)
  throw new Error(`The site cannot start. Fix these settings in .env:\n${lines.join('\n')}`)
}
