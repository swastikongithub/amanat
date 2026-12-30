import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// 320 is what a computer shows at 400% zoom.
const WIDTHS = [320, 360, 390, 820, 1440]

// Signs in a test user in this browser, through the developer sign-in.
export async function signIn(page, user, { staff, tour } = {}) {
  const res = await page.request.post('/api/auth/dev', {
    headers: { Origin: new URL(test.info().project.use.baseURL).origin },
    data: { user, ...(staff ? { staff } : { adult: true, consent: true }) },
  })
  expect(res.ok()).toBe(true)
  // Most tests are about people who know their way: no tour stands on the page. tour.spec.js begins without this.
  if (!staff && !tour) await request(page, 'PUT', '/me/settings', { toured: true })
}

// A student of their own for each test, so that tests can run side by side.
const own = () => [...test.info().testId].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 89_999, 7) + 10_000
export async function newStudent(page, options) {
  await signIn(page, `student${own()}`, options)
  return `student${own()}`
}

// An owner of their own for each test, already verified by a call from an admin.
export async function newOwner(page, pg = 'Test PG 2') {
  await signIn(page, `owner${own()}`)
  const { id } = await request(page, 'POST', '/owner/claims', { building: await pgNamed(page, pg), name: 'Test Owner', role: 'owner' })
  const admin = await page.context().browser().newContext()
  await signIn(admin, 'admin', { staff: true })
  const { code } = await request(admin, 'POST', `/staff/claims/${id}/call`, { number: '+91 90000 00001', source: 'Test board at the gate' })
  await admin.close()
  await request(page, 'POST', `/owner/claims/${id}/code`, { code })
  return id
}

// The student behind toldCase, to sign in again.
export const otherStudent = () => `student${own() - 9_000}`

// A case of another student that this owner was told about.
export async function toldCase(page, pg = 'Test PG 2') {
  const other = await page.context().browser().newContext()
  await signIn(other, otherStudent())
  const stay = await sendCase(other, { pg })
  await signIn(other, 'admin', { staff: true })
  const { items } = await request(other, 'GET', '/staff/check')
  for (const { id } of items.filter((i) => i.kind === 'case' && i.pg === pg)) {
    await request(other, 'POST', `/staff/check/cases/${id}/declare`, { free: true })
    const c = await request(other, 'GET', `/staff/check/cases/${id}`)
    if (c.stay !== stay) continue
    const { files, payments } = await request(other, 'GET', `/staff/check/stays/${stay}`)
    await request(other, 'PUT', `/staff/check/stays/${stay}`, { decision: 'proven', papers: [files.find((f) => f.type === 'agreement').id], months: payments.map((p) => p.month), receipts: [], payees: [{ name: payments[0].payee, onDocument: true }], reason: '' })
    await request(other, 'POST', `/staff/check/cases/${id}/notify`, { how: 'phone', reached: true, note: 'Test call' })
    await other.close()
    return id
  }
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

// The sentence under the large words of My deposit.
export const says = (page, words) => expect(page.locator('.dep-say')).toContainText(words)

export const pgNamed = async (page, name) => (await request(page, 'GET', `/pgs?q=${encodeURIComponent(name)}`)).pgs[0].id

// Chooses a PG in a form, with the search that its field opens.
export async function pickPg(page, name) {
  await page.getByRole('button', { name: /^PG / }).click()
  const sheet = page.getByRole('dialog', { name: 'Find a PG by name' })
  await sheet.getByRole('searchbox').fill(name)
  await sheet.getByRole('listitem').getByRole('button', { name: new RegExp(`^${name} `) }).click()
  await expect(sheet).toBeHidden()
}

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

async function noSidewaysScroll(page) {
  const { wide, view } = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: window.innerWidth }))
  expect(wide, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(view)
}

// Text that is cut off, or pushed out of its box, at this width. The row of Find a PG runs over both edges on purpose.
async function nothingSpills(page) {
  const spills = await page.evaluate(() => [...document.querySelectorAll('main *, header *, footer *')].filter((el) => {
    if (!el.childNodes.length || el.closest('.wide-t, .tabs, .many, .sky, .drift, .horizon, [hidden], .sr-only')) return false
    const box = el.getBoundingClientRect()
    return box.width > 0 && (box.right > window.innerWidth + 1 || box.left < -1)
  }).map((el) => `${el.tagName}.${el.className}: ${el.textContent.slice(0, 40)}`))
  expect(spills).toEqual([])
}

// An amount of money that stands on two lines, such as "₹14,00" and "0".
async function noBrokenAmount(page) {
  const broken = await page.evaluate(() => {
    const found = [], words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange()
    while (words.nextNode()) for (const amount of words.currentNode.data.matchAll(/₹[\d,]+/g)) {
      range.setStart(words.currentNode, amount.index); range.setEnd(words.currentNode, amount.index + amount[0].length)
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(`${amount[0]} in ${words.currentNode.data.slice(0, 60)}`)
    }
    return found
  })
  expect(broken).toEqual([])
}

export async function accessible(page, { resize = true } = {}) {
  // Show the whole page at once, so that a bar at the bottom of the screen does not cover anything.
  const { width } = page.viewportSize()
  await page.waitForLoadState('networkidle')
  if (resize) await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) })
  const { violations } = await new AxeBuilder({ page }).options({ rules: { 'heading-order': { enabled: true } } }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
}

// Opens a page at every width: it fits, nothing is cut off, it is accessible, and nothing goes wrong in the console.
export async function fitsEverywhere(page, path, { expected } = {}) {
  const problems = []
  page.on('console', (m) => { if (m.type() === 'error' && !expected?.test(m.text())) problems.push(m.text()) })
  page.on('pageerror', (e) => problems.push(e.message))
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0)
    await noSidewaysScroll(page)
    await nothingSpills(page)
    await noBrokenAmount(page)
    if (width === 390 || width === 1440) await accessible(page)
  }
  expect([...new Set(problems)]).toEqual([])
}

// A student who left 62 days ago with everything a checker needs: a paper, and proof of rent for 2 months.
export async function provable(page, { pg = 'Test PG 1', left = 62 } = {}) {
  const stay = await addStay(page, { pg, movedIn: daysAgo(400) })
  await addFile(page, stay, { type: 'agreement' })
  for (const n of [5, 6]) {
    const file = await addFile(page, stay, { type: 'rent_payment' }, Buffer.concat([PIXEL, Buffer.from(stay + n)]))
    await request(page, 'PUT', `/stays/${stay}/rent/${monthsAgo(n)}`, { rent: 700000, method: 'upi', payee: `${stay}@upi`, transactionId: `${stay.slice(-8)}${n}`, file: file.id })
  }
  if (left) await leave(page, stay, left)
  return stay
}

export async function sendCase(page, options) {
  const stay = await provable(page, options)
  await request(page, 'POST', `/stays/${stay}/case`, { true: true })
  return stay
}

// An admin opens something that waits for a check, and first says that they have no link to the PG.
export async function openCheck(page, kind, { pg = 'Test PG 1', declare = true } = {}) {
  // Nobody has said anything about this PG yet when the question must still be there.
  await signIn(page, declare ? 'admin' : 'reviewer2', { staff: true })
  const { items } = await request(page, 'GET', '/staff/check')
  const { id } = items.find((i) => i.kind === kind && i.pg === pg)
  const path = `/${{ case: 'cases', stay: 'stays', review: 'reviews', words: 'words' }[kind]}/${id}`
  if (declare) await request(page, 'POST', `/staff/check${path}/declare`, { free: true })
  return `/staff${path}`
}

// Someone comes back to a tab after half a minute. The page asks again, and the server fails every time. Needs page.clock.install() first.
// times: how often the page tries before it gives up.
export async function refreshFails(page, address, times = 2) {
  let answered = 0
  await page.route(address, (r) => r.fulfill({ status: 500, json: { error: { code: 'server' } } }))
  page.on('requestfinished', async (r) => { if ((await r.response())?.status() === 500) answered++ })
  await page.clock.runFor(31_000)
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(async () => { await page.clock.runFor(1_000); return answered }).toBe(times)
  // The page draws what it now knows.
  await page.clock.runFor(1_000)
  await page.unroute(address)
}
