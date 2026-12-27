import { describe, expect, it } from 'vitest'
import { loadEnv } from '../src/config/env.js'

const good = {
  APP_URL: 'https://amanat.example/',
  MONGODB_URI: 'mongodb+srv://example.test/amanat',
  SESSION_SECRET: 'x'.repeat(32),
  GOOGLE_CLIENT_ID: 'id',
  GOOGLE_CLIENT_SECRET: 'secret',
  S3_BUCKET: 'bucket',
  S3_ENDPOINT: 'https://files.example.test',
  S3_ACCESS_KEY_ID: 'id',
  S3_SECRET_ACCESS_KEY: 'secret',
  EMAIL_API_KEY: 'key',
  EMAIL_FROM: 'Amanat <hello@example.test>',
  BACKUP_KEY: 'b'.repeat(32),
  TRUST_PROXY: '1',
}

describe('settings', () => {
  it('treats a missing NODE_ENV as the live site', () => {
    expect(loadEnv(good).NODE_ENV).toBe('production')
  })

  it('needs private file storage on the live site', () => {
    expect(() => loadEnv({ ...good, S3_BUCKET: '' })).toThrow('S3_BUCKET: is missing')
  })

  it('needs a key for the backups on the live site, and a long one', () => {
    expect(() => loadEnv({ ...good, BACKUP_KEY: '' })).toThrow('BACKUP_KEY: is missing')
    expect(() => loadEnv({ ...good, BACKUP_KEY: 'short' })).toThrow('BACKUP_KEY: must be at least 32 characters')
    expect(loadEnv({ ...good, NODE_ENV: 'development', BACKUP_KEY: '' }).BACKUP_KEY).toBeUndefined()
  })

  it('names every missing setting at once', () => {
    expect(() => loadEnv({})).toThrow(/APP_URL: is missing\n- MONGODB_URI: is missing\n- SESSION_SECRET: is missing/)
  })

  it('treats a blank line as missing', () => {
    expect(() => loadEnv({ ...good, GOOGLE_CLIENT_SECRET: '' })).toThrow('GOOGLE_CLIENT_SECRET: is missing')
  })

  it('never repeats a secret in the message', () => {
    let message
    try { loadEnv({ ...good, SESSION_SECRET: 'short-secret' }) } catch (err) { message = err.message }
    expect(message).toContain('SESSION_SECRET: must be at least 32 characters')
    expect(message).not.toContain('short-secret')
  })

  it('refuses the developer sign-in outside development', () => {
    for (const NODE_ENV of ['production', 'test']) {
      expect(() => loadEnv({ ...good, NODE_ENV, ALLOW_DEV_SIGNIN: 'true' })).toThrow('ALLOW_DEV_SIGNIN')
    }
  })

  it('keeps ratings and reviews off the live site', () => {
    expect(loadEnv(good).PUBLIC_RATINGS).toBe(false)
    expect(() => loadEnv({ ...good, PUBLIC_RATINGS: 'true' })).toThrow('PUBLIC_RATINGS')
  })

  it('keeps the reader of papers off the live site', () => {
    expect(loadEnv(good).READ_PAPERS).toBe(false)
    for (const NODE_ENV of ['production', 'test']) expect(() => loadEnv({ ...good, NODE_ENV, READ_PAPERS: 'true' })).toThrow('READ_PAPERS')
    expect(loadEnv({ ...good, NODE_ENV: 'development', READ_PAPERS: 'true' }).READ_PAPERS).toBe(true)
  })

  it('needs https on the live site', () => {
    expect(() => loadEnv({ ...good, APP_URL: 'http://amanat.example' })).toThrow('APP_URL')
  })

  it('refuses a live site where nobody could sign in, because it does not know about its proxy', () => {
    for (const TRUST_PROXY of ['0', '', undefined]) expect(() => loadEnv({ ...good, TRUST_PROXY })).toThrow(/TRUST_PROXY: must be 1 or more/)
    expect(loadEnv({ ...good, TRUST_PROXY: '2' }).TRUST_PROXY).toBe(2)
    // On a computer there is no proxy.
    expect(loadEnv({ ...good, NODE_ENV: 'development', TRUST_PROXY: undefined }).TRUST_PROXY).toBe(0)
  })

  it('reads the staff lists without caring about spaces or capitals', () => {
    expect(loadEnv({ ...good, ADMIN_EMAILS: ' A@Example.test , b@example.test,' }).ADMIN_EMAILS).toEqual(['a@example.test', 'b@example.test'])
  })
})
