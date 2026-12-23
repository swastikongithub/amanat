import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

export const WIDTHS = [360, 390, 820, 1440]

// Signs in a test user in this browser, through the developer sign-in.
export async function signIn(page, user, { staff } = {}) {
  const res = await page.request.post('/api/auth/dev', {
    headers: { Origin: new URL(test.info().project.use.baseURL).origin },
    data: { user, ...(staff ? { staff } : { adult: true, consent: true }) },
  })
  expect(res.ok()).toBe(true)
}

// A student of their own for each test, so that tests can run side by side.
export async function newStudent(page) {
  const number = [...test.info().testId].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 89_999, 7) + 10_000
  await signIn(page, `student${number}`)
  return `student${number}`
}

const send = (page, method, path, data) => page.request.fetch(`/api${path}`, {
  method, headers: { Origin: new URL(test.info().project.use.baseURL).origin, ...(Buffer.isBuffer(data) && { 'Content-Type': 'application/octet-stream' }) }, data,
})
export async function request(page, method, path, data) {
  const res = await send(page, method, path, data)
  expect([method, path, res.status()]).toEqual([method, path, expect.any(Number)])
  expect(res.ok(), `${method} ${path}: ${res.status()} ${res.ok() ? '' : await res.text()}`).toBe(true)
  return res.json()
}

export const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

export async function addFile(page, stay, about, body = PIXEL) {
  const { id } = await request(page, 'POST', `/stays/${stay}/uploads`, { size: body.length, ...about })
  return (await request(page, 'PUT', `/stays/${stay}/uploads/${id}?at=0`, body)).file
}

export const pgNamed = async (page, name) => (await request(page, 'GET', `/pgs?q=${encodeURIComponent(name)}`)).pgs[0].id

export const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
export const monthsAgo = (n) => { const d = new Date(`${daysAgo(0).slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7) }
export const monthLong = (month) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })

// A finished record, made through the API.
export async function addStay(page, { pg = 'Test PG 1', movedIn, photos = false, ...change } = {}) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  const { id } = await request(page, 'POST', '/stays', { building: await pgNamed(page, pg), movedIn: movedIn ?? today })
  await request(page, 'PATCH', `/stays/${id}`, { deposit: 1400000, rent: 700000, depositHow: 'upi', step: 5, finished: true, ...change })
  if (photos) for (const area of ['room', 'wall', 'bed', 'desk', 'cupboard']) await addFile(page, id, { type: 'room_photo', area })
  return id
}

// Moved out some days ago, with 30 days to pay the deposit back.
export async function leave(page, stay, days, { cuts = [] } = {}) {
  await request(page, 'PUT', `/stays/${stay}/moved-out`, { on: daysAgo(days), cuts })
}

export async function noSidewaysScroll(page) {
  const { wide, view } = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: window.innerWidth }))
  expect(wide, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(view)
}

// Text that is cut off, or pushed out of its box, at this width.
export async function nothingSpills(page) {
  const spills = await page.evaluate(() => [...document.querySelectorAll('main *, header *, footer *')].filter((el) => {
    if (!el.childNodes.length || el.closest('.scroll-x, .wide-t, .tabs, .posters, .sky, [hidden], .sr-only')) return false
    const box = el.getBoundingClientRect()
    return box.width > 0 && (box.right > window.innerWidth + 1 || box.left < -1)
  }).map((el) => `${el.tagName}.${el.className}: ${el.textContent.slice(0, 40)}`))
  expect(spills).toEqual([])
}

export async function accessible(page) {
  // Show the whole page at once, so that a bar at the bottom of the screen does not cover anything.
  const { width } = page.viewportSize()
  await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) })
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
}
