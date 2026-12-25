import { EventEmitter } from 'node:events'
import puppeteer from 'puppeteer-core'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { makePdf } from '../src/services/pdf.js'

// Browsers that have made their PDF, and then take their time to go, as on a busy computer.
let browsers
beforeEach(() => {
  browsers = []
  vi.spyOn(puppeteer, 'launch').mockImplementation(async () => {
    const child = Object.assign(new EventEmitter(), { exitCode: null, signalCode: null, kill: vi.fn(() => true) })
    const gone = new Promise((resolve) => { child.once('exit', resolve) })
    const page = { setJavaScriptEnabled: async () => {}, setRequestInterception: async () => {}, on: () => {}, setContent: async () => {}, pdf: async () => new Uint8Array(Buffer.from('%PDF-test')) }
    const browser = { newPage: vi.fn(async () => page), process: () => child, close: vi.fn(() => gone), leave: () => { child.exitCode = 0; child.emit('exit', 0) } }
    browsers.push(browser)
    return browser
  })
})
afterEach(() => vi.restoreAllMocks())

const words = { title: 'Test', css: '', body: '' }
const soon = (promise) => Promise.race([promise, new Promise((resolve) => { setTimeout(() => resolve('still waiting'), 500) })])

it('gives the PDF at once, and does not let the student wait until the browser is gone', async () => {
  expect(String(await soon(makePdf(words)))).toBe('%PDF-test')
  browsers[0].leave()
})

it('opens the next browser only when one of the others is gone, because each needs much memory', async () => {
  const all = Array.from({ length: RULES.pdfsAtOnce + 1 }, () => makePdf(words))
  await soon(Promise.all(all))
  expect(browsers).toHaveLength(RULES.pdfsAtOnce)
  browsers[0].leave()
  expect(String(await soon(all.at(-1)))).toBe('%PDF-test')
  for (const b of browsers.slice(1)) b.leave()
})

it('also ends the browser when the PDF fails, and gives its place to the next', async () => {
  for (let i = 0; i <= RULES.pdfsAtOnce; i++) {
    puppeteer.launch.mockRejectedValueOnce(new Error('no browser'))
    await expect(makePdf(words)).rejects.toThrow('no browser')
  }
  puppeteer.launch.mockImplementationOnce(async () => Object.assign(await puppeteer.launch(), { newPage: async () => { throw new Error('broken page') } }))
  await expect(soon(makePdf(words))).rejects.toThrow('broken page')
  browsers[0].leave()
  expect(String(await soon(makePdf(words)))).toBe('%PDF-test')
  browsers.at(-1).leave()
})
