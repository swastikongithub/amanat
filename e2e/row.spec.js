import { expect, test } from '@playwright/test'
import { accessible } from './helpers.js'

// The row of PGs on the first screen of Find a PG. By walking time: Test PG 3, 1, 5, 2, and 4, whose walk nobody knows.
const LONG = 'Test PG with a very long name for girls and working women'
const list = '**/api/pgs?*'
const name = (page) => page.locator('main section').first().getByRole('heading', { level: 2 })
const slider = (page) => page.getByRole('slider', { name: 'PGs by walking time' })
const phone = { width: 390, height: 844 }

const longName = (page, how = (pgs) => [{ ...pgs[0], name: LONG }]) => page.route(list, async (route) => {
  const answer = await route.fetch()
  const pgs = how((await answer.json()).pgs)
  await route.fulfill({ json: { total: pgs.length, pgs } })
})

test('it opens with the third PG by walking time, and remembers the last one in this tab', async ({ page }) => {
  await page.goto('/pgs')
  await expect(name(page)).toHaveText('Test PG 5')
  await page.getByRole('button', { name: 'Next PG' }).click()
  await expect(name(page)).toHaveText('Test PG 2')
  await page.reload()
  await expect(name(page)).toHaveText('Test PG 2')
  await page.getByRole('link', { name: 'See this PG: Test PG 2' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 2' })).toBeVisible()
  await page.goBack()
  await expect(name(page)).toHaveText('Test PG 2')
})

test('arrow keys and arrow buttons go one by one, and stop at both ends', async ({ page }) => {
  await page.goto('/pgs')
  await slider(page).press('ArrowRight')
  await expect(name(page)).toHaveText('Test PG 2')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /^Test PG 2\. No records yet\. .*₹8,500 a month, advertised\. 12 minutes on foot to LPU$/)
  await slider(page).press('End')
  await expect(name(page)).toHaveText('Test PG 4')
  const [before, next] = ['PG before this one', 'Next PG'].map((label) => page.getByRole('button', { name: label }))
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await next.click({ force: true })
  await expect(name(page)).toHaveText('Test PG 4')
  // Five quick presses all count, also while the row is still moving.
  for (let i = 0; i < 4; i++) await before.click()
  await expect(name(page)).toHaveText('Test PG 3')
  await expect(before).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('main section').first().getByRole('status').last()).toContainText('Test PG 3. No records yet')
})

test('a mouse drags the row, and a tap on a small PG brings it to the middle', async ({ page }) => {
  await page.goto('/pgs')
  await expect(name(page)).toHaveText('Test PG 5')
  const place = (i) => page.locator('.one-pg').nth(i).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e)
  await page.mouse.move(640, 400)
  await page.mouse.down()
  await page.mouse.move(630, 400)
  const from = await place(2)
  await page.mouse.move(480, 400, { steps: 5 })
  // The PG under the mouse has moved exactly as far as the mouse.
  expect(await place(2) - from).toBeCloseTo(-150, 0)
  await page.mouse.move(300, 400, { steps: 5 })
  // A hand that stops before it lets go does not throw the row further.
  await page.waitForTimeout(120)
  await page.mouse.up()
  await expect(name(page)).toHaveText('Test PG 2')
  await expect.poll(() => place(3)).toBeCloseTo(640, 0)
  await page.locator('.one-pg', { hasText: 'Test PG 5' }).locator('p').click()
  await expect(name(page)).toHaveText('Test PG 5')
})

test('on a phone, two PGs can be compared from the first screen', async ({ page }) => {
  await page.setViewportSize(phone)
  await page.goto('/pgs')
  const first = page.locator('main section').first()
  await first.getByRole('button', { name: 'Compare Test PG 5' }).click()
  await expect(page.getByText('Test PG 5 is picked. Now pick one or two more.')).toBeVisible()
  await expect(first.getByRole('button', { name: 'Compare Test PG 5' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Next PG' }).click()
  await first.getByRole('button', { name: 'Compare Test PG 2' }).click()
  await first.getByRole('link', { name: 'Compare 2' }).click()
  await expect(page).toHaveURL('/compare')
})

test.describe('with a finger', () => {
  test.use({ viewport: phone, hasTouch: true, isMobile: true })
  const swipe = async (page, [x0, y0], [x1, y1]) => {
    const client = await page.context().newCDPSession(page)
    const touch = (type, x, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await touch('touchStart', x0, y0)
    for (let i = 1; i <= 8; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8); await page.waitForTimeout(16) }
    await touch('touchEnd')
  }
  test('a swipe goes to the next PG, and up and down always scrolls the page', async ({ page }) => {
    await page.goto('/pgs')
    await expect(name(page)).toHaveText('Test PG 5')
    await swipe(page, [300, 300], [120, 300])
    await expect(name(page)).toHaveText('Test PG 2')
    // Also with the thumb on the words below the panes.
    await swipe(page, [80, 520], [280, 520])
    await expect(name(page)).toHaveText('Test PG 5')
    await swipe(page, [200, 400], [200, 150])
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
    await expect(name(page)).toHaveText('Test PG 5')
  })
})

test('with reduced motion the row simply changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/pgs')
  await slider(page).press('ArrowRight')
  await expect(name(page)).toHaveText('Test PG 2')
  await expect(page.locator('.horizon')).not.toHaveClass(/moves/)
})

for (const [width, height] of [[1440, 900], [390, 844], [360, 640]]) {
  test(`a very long name is never cut, and covers nothing, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await longName(page)
    await page.goto('/pgs')
    await expect(name(page)).toHaveText(LONG)
    const { box, all } = await name(page).evaluate((h) => {
      const r = document.createRange(); r.selectNodeContents(h)
      const rect = (el) => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom } }
      return { box: rect(r), all: [...document.querySelectorAll('.known, .first-act > *, .meaning, .round')].map((el) => [el.className, rect(el)]) }
    })
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(width)
    for (const [what, other] of all) expect([what, other.left >= box.right - 1 || other.right <= box.left + 1 || other.top >= box.bottom - 3 || other.bottom <= box.top + 3]).toEqual([what, true])
  })
}

for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720], [820, 1180], [390, 844], [360, 640], [320, 700]]) {
  test(`name, button and the next heading are all in view at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/pgs')
    const bar = page.getByRole('navigation', { name: 'Quick links' })
    const bottom = await bar.isVisible() ? (await bar.boundingBox()).y : height
    for (const thing of [name(page), page.getByRole('link', { name: /^See this PG/ }), page.getByRole('heading', { name: 'All 5 PGs' })]) {
      const box = await thing.boundingBox()
      expect(box.y).toBeGreaterThan(0)
      expect(box.y + box.height).toBeLessThanOrEqual(bottom)
    }
    // The waterline stays where it is, whichever PG is chosen.
    const ground = () => page.locator('.stands').first().evaluate((el) => el.style.top)
    const first = await ground()
    for (const key of ['Home', 'ArrowRight', 'End']) { await slider(page).press(key); await page.waitForTimeout(100); expect(await ground()).toBe(first) }
    const { wide, view } = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: window.innerWidth }))
    expect(wide).toBeLessThanOrEqual(view)
  })
}

test('with ratings switched off there is no count, no light and no empty place for them', async ({ page }) => {
  await page.goto('/pgs')
  await expect(name(page)).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/got all of it|Each light|really paid|review|rating/i)
  await expect(page.locator('main').getByText('No records yet').first()).toBeVisible()
  await accessible(page)
})

test('of 200 PGs only those in sight are drawn, and the end is one key away', async ({ page }) => {
  await longName(page, (pgs) => Array.from({ length: 200 }, (_, i) => ({ ...pgs[0], id: String(i).padStart(24, '0'), name: `Test PG ${i}`, walkMinutes: i })))
  await page.goto('/pgs')
  await expect(page.getByRole('heading', { name: 'All 200 PGs' })).toBeVisible()
  expect(await page.locator('.one-pg').count()).toBeLessThanOrEqual(12)
  await slider(page).press('End')
  await expect(name(page)).toHaveText('Test PG 199')
  expect(await page.locator('.one-pg').count()).toBeLessThanOrEqual(12)
})

test.describe('Search', () => {
  test('waits for a pause in the typing, finds with pictures, and can show everything it found', async ({ page }) => {
    const asked = []
    page.on('request', (r) => { if (/[?&]q=/.test(r.url())) asked.push(new URL(r.url()).searchParams.get('q')) })
    await page.goto('/pgs')
    await page.getByRole('button', { name: 'Search' }).click()
    const sheet = page.getByRole('dialog', { name: 'Find a PG by name' })
    await expect(sheet.getByRole('searchbox')).toBeFocused()
    await page.keyboard.type('pg 2', { delay: 30 })
    await expect(sheet.getByRole('link', { name: /^Test PG 2.*No records yet$/ })).toBeVisible()
    expect(asked).toEqual(['pg 2'])
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/pgs?q=pg%202')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 PG named “pg 2” for anyone in both areas at any cost')
  })

  test('says the true reason when it does not work', async ({ page, context }) => {
    await page.goto('/pgs')
    await expect(name(page)).toBeVisible()
    let status = 429
    await page.route('**/api/pgs?q=*', (r) => r.fulfill({ status, json: {} }))
    await page.getByRole('button', { name: 'Search' }).click()
    const sheet = page.getByRole('dialog', { name: 'Find a PG by name' })
    await expect(sheet.getByRole('searchbox')).toBeFocused()
    await page.keyboard.type('a')
    await expect(sheet.getByText('That was a lot of requests in a short time.')).toBeVisible()
    status = 500
    await page.keyboard.type('b')
    await expect(sheet.getByText('This is our fault, not yours.')).toBeVisible()
    await page.unroute('**/api/pgs?q=*')
    await page.keyboard.type('c')
    await expect(sheet.getByText('No PG here has “abc” in its name.')).toBeVisible()
    await expect(sheet.getByRole('link', { name: 'Tell us its name' })).toHaveAttribute('href', '/pgs/new')
    await context.setOffline(true)
    await page.keyboard.type('d')
    await expect(sheet.getByText('You are offline. Search works again when you are back online.')).toBeVisible()
  })
})
