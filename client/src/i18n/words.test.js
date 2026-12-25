import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import en from './en.json'
import { FIRST } from './first.js'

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

it('sends the words of the first pages with the first file, and nothing else', () => {
  // Everything that main.jsx leads to without a page of App.jsx in between. Those pages wait for the other words.
  const seen = new Map()
  const read = (url) => {
    if (seen.has(url.href) || !/\.jsx?$/.test(url.pathname)) return
    const code = readFileSync(url, 'utf8').replace(/^\s*\/\/.*$/gm, '')
    seen.set(url.href, code)
    const links = [...code.matchAll(/(?:from|^import) '(\.[^']+)'/gm), ...(url.pathname.endsWith('/App.jsx') ? [] : code.matchAll(/import\('(\.[^']+)'\)/g))]
    for (const [, to] of links) read(new URL(to, url))
  }
  read(new URL('main.jsx', src))
  const used = Object.keys(en).filter((part) => [...seen.values()].some((code) => new RegExp(`['\`]${part}\\.[a-zA-Z$]|\\bt\\('${part}'`).test(code)))
  expect(seen.size).toBeGreaterThan(50)
  expect(FIRST.toSorted()).toEqual(used.toSorted())
})

it('uses plain words: no exclamation marks, and no words that accuse', () => {
  expect(JSON.stringify(en)).not.toMatch(/!|\b(fraud|scam|cheater|blacklist\w*)\b/i)
})
