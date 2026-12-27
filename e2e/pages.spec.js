import { expect, test } from '@playwright/test'
import { addFile, addStay, daysAgo, fitsEverywhere, leave, newOwner, newStudent, openCheck, pgNamed, request, sendCase, signIn, toldCase } from './helpers.js'

const firstPg = async (page) => (await (await page.request.get('/api/pgs?q=Test%20PG%201')).json()).pgs[0].id

const PAGES = {
  'find a PG': '/pgs',
  'one PG': async (page) => `/pgs/${await firstPg(page)}`,
  compare: '/compare',
  'add a missing PG': '/pgs/new',
  'sign up': '/signin',
  'how it works': '/how',
  help: '/help',
  'privacy and terms': '/privacy',
  'not found': '/nothing/here',
  'staff sign in': '/staff/signin',
  'staff PG list': { path: '/staff/pgs', staff: 'admin' },
  'My deposit, just started': { path: '/me', stay: {} },
  'My deposit, no record yet': { path: '/me', student: true },
  'My deposit, living there': { path: '/me', stay: { photos: true, movedIn: daysAgo(141) } },
  rent: { path: '/me/rent', stay: { movedIn: daysAgo(70) } },
  'My deposit, moved out': { path: '/me', stay: { movedIn: daysAgo(300) }, left: 10 },
  'My deposit, late': { path: '/me', stay: { movedIn: daysAgo(300) }, left: 33 },
  'two records': async (page) => { await newStudent(page); await leave(page, await addStay(page, { movedIn: daysAgo(300) }), 33); await addStay(page, { pg: 'Test PG 2', movedIn: daysAgo(30) }); return '/me' },
  'two records, on another page': async (page) => { await newStudent(page); await leave(page, await addStay(page, { movedIn: daysAgo(300) }), 33); await addStay(page, { pg: 'Test PG 2', movedIn: daysAgo(30) }); return '/me/refund' },
  leaving: { path: '/me/leaving', stay: { movedIn: daysAgo(70) }, leaveOn: daysAgo(-60) },
  'last day': { path: '/me/last-day', stay: { movedIn: daysAgo(70), photos: true } },
  refund: { path: '/me/refund', stay: { movedIn: daysAgo(300) }, left: 33 },
  'case file': { path: '/me/case-file', stay: { movedIn: daysAgo(300), photos: true }, left: 33 },
  'staff messages': { path: '/staff/messages', staff: 'admin' },
  'change a record': async (page) => { await newStudent(page); return `/me/start?edit=${await addStay(page)}&step=2` },
  'start a record': { path: '/me/start', student: true },
  'saved proof': { path: '/me/proof', stay: {} },
  'room photos': { path: '/me/photos', stay: { photos: true } },
  settings: { path: '/me/settings', student: true },
  'share a case': { path: '/me/share', stay: { movedIn: daysAgo(400) }, left: 62 },
  'a case that was sent': async (page) => { await newStudent(page); await sendCase(page); return '/me/share' },
  'staff queue': async (page) => { await newStudent(page); await sendCase(page); await signIn(page, 'admin', { staff: true }); return '/staff' },
  'staff, one case': async (page) => { await newStudent(page); await sendCase(page); return openCheck(page, 'case') },
  'staff, proof of a stay': async (page) => { await newStudent(page); await sendCase(page); return openCheck(page, 'stay') },
  'claim a PG': '/owners',
  'claim a PG, waiting for our call': async (page) => {
    await newStudent(page)
    await request(page, 'POST', '/owner/claims', { building: await pgNamed(page, 'Test PG 2'), name: 'Test Owner', role: 'owner' })
    return '/owners'
  },
  'an owner’s page': async (page) => { await newOwner(page); await toldCase(page); return '/owner' },
  'an owner replies to a case': async (page) => { await newOwner(page); return `/owner/cases/${await toldCase(page)}` },
  'staff, an owner claim': async (page) => { const id = await newOwner(page); await signIn(page, 'admin', { staff: true }); return `/staff/claims/${id}` },
  'activity log': { path: '/staff/log', staff: 'admin' },
}

for (const [name, target] of Object.entries(PAGES)) {
  test(`${name}: fits at every width and is accessible`, async ({ page }) => {
    if (target.staff) await signIn(page, target.staff, { staff: true })
    if (target.student || target.stay) await newStudent(page)
    if (target.stay) {
      const stay = await addStay(page, target.stay)
      await addFile(page, stay, { type: 'agreement' })
      if (target.leaveOn) await request(page, 'PUT', `/stays/${stay}/leave-on`, { on: target.leaveOn })
      if (target.left) await leave(page, stay, target.left)
    }
    const path = typeof target === 'function' ? await target(page) : target.path ?? target
    await fitsEverywhere(page, path)
  })
}

test('staff, before a case opens: fits at every width and is accessible', async ({ page }) => {
  await newStudent(page)
  await sendCase(page)
  // The server refuses to show the case until the question is answered.
  await fitsEverywhere(page, await openCheck(page, 'case', { declare: false }), { expected: /status of 403/ })
})

test('what we keep: on a phone every answer has the whole width', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/privacy')
  const row = page.locator('tbody tr').first()
  await expect(row).toBeVisible()
  const boxes = await row.locator('th,td').evaluateAll((cells) => cells.map((c) => { const { x, y, width } = c.getBoundingClientRect(); return { x, y, width } }))
  expect(new Set(boxes.map((b) => b.x)).size).toBe(1)
  expect(boxes.every((b, i) => b.width > 300 && (!i || b.y > boxes[i - 1].y))).toBe(true)
  await expect(page.getByRole('columnheader', { name: 'How long' })).toHaveCount(1)
})

test('every link on every public page leads to a page that exists', async ({ page }) => {
  const seen = new Set()
  const queue = ['/pgs']
  while (queue.length) {
    const path = queue.pop()
    if (seen.has(path)) continue
    seen.add(path)
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'We can’t find that page' })).toHaveCount(0)
    const links = await page.locator('a[href^="/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')))
    // "Sign in" takes the page they come from along. It is one page all the same.
    queue.push(...links.map((to) => to.replace(/^\/signin\?.*/, '/signin')))
  }
  expect(seen.size).toBeGreaterThan(8)
  expect([...seen].filter((p) => p.startsWith('/staff'))).toEqual([])
})

test('the first load sends less than 200 KB of JavaScript over the line', async ({ page }) => {
  const sizes = []
  page.on('requestfinished', (req) => { if (req.url().endsWith('.js')) sizes.push(req.sizes().then((s) => s.responseBodySize)) })
  await page.goto('/pgs', { waitUntil: 'networkidle' })
  const bytes = (await Promise.all(sizes)).reduce((a, b) => a + b, 0)
  expect(bytes).toBeGreaterThan(50_000)
  expect(bytes).toBeLessThan(200_000)
})

test('pages do not jump while they load, even when the answers are slow', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(70) })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/**', async (route) => { await new Promise((r) => setTimeout(r, 400)); await route.continue() })
  await page.addInitScript(() => {
    window.moved = 0
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.moved += e.value }).observe({ type: 'layout-shift', buffered: true })
  })
  for (const path of ['/pgs', `/pgs/${await firstPg(page)}`, '/compare', '/me', '/me/rent', '/me/proof', '/me/settings', '/me/start', '/owners']) {
    await page.goto(path, { waitUntil: 'networkidle' })
    // Google calls less than 0.1 good.
    expect([path, await page.evaluate(() => window.moved < 0.1 || window.moved)]).toEqual([path, true])
  }
})

test('a keyboard alone can skip the header, search, and open a PG', async ({ page }) => {
  await page.goto('/pgs')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to the page' })).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  // First the three choices of the sentence, then the row of PGs.
  await expect(page.getByRole('button', { name: 'anyone' })).toBeFocused()
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  await expect(page.getByRole('slider', { name: 'PGs by walking time' })).toBeFocused()
  await page.getByRole('button', { name: 'Search' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('searchbox', { name: 'PG name' })).toBeFocused()
  await page.keyboard.type('pg 2')
  const found = page.getByRole('dialog').getByRole('link', { name: /^Test PG 2/ })
  await expect(found).toBeVisible()
  for (let i = 0; i < 4 && !(await found.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 2' })).toBeVisible()
  await expect(page.locator('main')).toBeFocused()
})

test('on a phone, the header, the bar and the footer together lead to every page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/compare')
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Search' })).toBeVisible()
  // Find a PG has a title and a Search of its own, and no header above them.
  await page.goto('/pgs')
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
  await expect(page.locator('main').getByRole('button', { name: 'Search' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Quick links' }).getByRole('link')).toHaveText(['Find a PG', 'My deposit', 'Help'])
  const more = page.getByRole('navigation', { name: 'More pages' })
  await expect(more.getByRole('link')).toHaveText(['All PGs', 'Compare', 'Add a missing PG', 'How it works', 'Claim your PG', 'Help', 'Privacy and terms'])
  await more.getByRole('link', { name: 'How it works' }).click()
  await expect(page).toHaveURL('/how')
})

test('the phone bar stays at the bottom of the screen, and hides where a page has its own button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const bar = page.getByRole('navigation', { name: 'Quick links' })
  for (const path of ['/pgs', '/compare', '/nothing/here']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const box = await bar.boundingBox()
    expect(Math.round(box.y + box.height)).toBe(844)
  }
  for (const path of ['/signin', `/pgs/${await firstPg(page)}`]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(bar).toHaveCount(0)
  }
})

test('every icon that a browser asks for is a picture', async ({ page }) => {
  await page.goto('/pgs')
  const links = await page.locator('link[rel=icon], link[rel=apple-touch-icon]').evaluateAll((all) => all.map((el) => el.getAttribute('href')))
  expect(links).toHaveLength(3)
  for (const path of [...links, '/favicon.ico']) {
    const res = await page.request.get(path)
    expect([path, res.status(), res.headers()['content-type']]).toEqual([path, 200, expect.stringMatching(/^image\//)])
    // It can really be drawn.
    expect(await page.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return i.naturalWidth > 0 }, path)).toBe(true)
  }
})
