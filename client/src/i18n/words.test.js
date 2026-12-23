import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import en from './en.json'

const src = new URL('../', import.meta.url)
const files = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.jsx'))
const find = (key) => key.split('.').reduce((part, k) => part?.[k], en)

it('has the words for every key that a screen uses', () => {
  const missing = files.flatMap((file) => {
    const code = readFileSync(new URL(file.replaceAll('\\', '/'), src), 'utf8')
    return [...code.matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1]).filter((key) => !find(key) && !find(`${key}_one`)).map((key) => `${file}: ${key}`)
  })
  expect(files.length).toBeGreaterThan(20)
  expect(missing).toEqual([])
})

it('uses plain words: no exclamation marks, and no words that accuse', () => {
  expect(JSON.stringify(en)).not.toMatch(/!|\b(fraud|scam|cheater|blacklist\w*)\b/i)
})
