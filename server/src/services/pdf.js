import { once } from 'node:events'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { RULES } from '../config/rules.js'

const font = (path) => `url(data:font/woff2;base64,${readFileSync(fileURLToPath(import.meta.resolve(path))).toString('base64')})`
const face = (name, weight, path) => `@font-face{font-family:'${name}';font-weight:${weight};src:${font(path)}}`

// Our own fonts travel inside the page, so Hindi and Punjabi look right on every server.
const FONTS = [
  face('Familjen Grotesk', '400 700', '@fontsource-variable/familjen-grotesk/files/familjen-grotesk-latin-wght-normal.woff2'),
  face('Familjen Rupee', '400 700', '@fontsource-variable/familjen-grotesk/files/familjen-grotesk-latin-ext-wght-normal.woff2'),
  ...[400, 600].flatMap((w) => [
    face('Mukta', w, `@fontsource/mukta/files/mukta-devanagari-${w}-normal.woff2`),
    face('Mukta Mahee', w, `@fontsource/mukta-mahee/files/mukta-mahee-gurmukhi-${w}-normal.woff2`),
  ]),
].join('\n')
export const FONT_FAMILY = "'Familjen Grotesk','Familjen Rupee','Mukta','Mukta Mahee',sans-serif"

// On the live site CHROME_PATH says where Chrome is. On this computer, the browser of the tests is used.
function browserPath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const root = fileURLToPath(new URL('../../../node_modules/playwright-core/.local-browsers', import.meta.url))
  const found = existsSync(root) && globSync('chromium_headless_shell-*/*/chrome-headless-shell*', { cwd: root }).find((f) => /shell(\.exe)?$/.test(f))
  if (!found) throw new Error('No browser for PDFs. Set CHROME_PATH.')
  return `${root}/${found}`
}

// `close()` waits up to 5 seconds for the browser to go. On Windows it then calls a command that stops this whole server
// until it is done. Nothing in the browser is worth keeping, so there it is ended at once.
async function end(browser) {
  const child = browser.process()
  if (process.platform !== 'win32') return browser.close()
  if (child.exitCode !== null || child.signalCode !== null) return
  const gone = once(child, 'exit')
  child.kill()
  await gone
}

let running = 0
const waiting = []
const nextTurn = () => { running--; waiting.shift()?.() }

// Each PDF needs a browser and about 200 MB for a second or two, so only a few are open at once.
async function withBrowser(work) {
  if (running >= RULES.pdfsAtOnce) await new Promise((go) => { waiting.push(go) })
  running++
  let browser
  try {
    browser = await puppeteer.launch({ executablePath: browserPath(), headless: 'shell', args: ['--disable-dev-shm-usage'] })
    return await work(browser)
  } finally {
    // The student gets the PDF now. Only the next one in line waits until this browser is gone.
    if (browser) end(browser).catch(() => {}).finally(nextTurn)
    else nextTurn()
  }
}

export const makePdf = ({ title, css, body }) => withBrowser(async (browser) => {
  const page = await browser.newPage()
  // The page is made of our own HTML and the student's words. It may run no code and load nothing.
  await page.setJavaScriptEnabled(false)
  await page.setRequestInterception(true)
  page.on('request', (r) => (/^(data:|about:)/.test(r.url()) ? r.continue() : r.abort()))
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${FONTS}${css}</style></head><body>${body}</body></html>`, { waitUntil: 'load', timeout: 20_000 })
  return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' } }))
})
