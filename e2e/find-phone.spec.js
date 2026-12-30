import { expect, test } from '@playwright/test'
import { accessible } from './helpers.js'

// Find a PG and Compare on a phone. Ratings are off, so every PG has no records. By walking time: Test PG 3, 1, 5, 2, and 4, whose walk nobody knows.
test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true })

const list = '**/api/pgs?*'
const title = (page) => page.getByRole('heading', { level: 1 })
const cards = (page) => page.locator('main li.big-card')
const card = (page, name) => page.getByRole('link', { name: new RegExp(`^${name}\\b`) })
const field = (page, words) => page.getByRole('button', { name: words, exact: true })
const sheetOf = (page) => page.getByRole('dialog', { name: 'Find a PG that fits' })
const many = (page, n) => page.route(list, async (route) => {
  const { pgs } = await (await route.fetch()).json()
  const all = Array.from({ length: n }, (_, i) => ({ ...pgs[0], id: String(i).padStart(24, '0'), name: `Test PG ${i}`, walkMinutes: i + 1 }))
  await route.fulfill({ json: { total: n, pgs: all } })
})

test('one title, one line, one field, and a list of large pictures', async ({ page }) => {
  const asked = []
  page.on('request', (r) => asked.push(r.url()))
  await page.goto('/pgs')
  await expect(title(page)).toHaveText('5 PGs near LPU')
  await expect(page.getByText('Shortest walk first')).toBeVisible()
  await expect(field(page, 'Anyone, both areas, any cost')).toBeVisible()
  await expect(cards(page).locator('h2')).toHaveText(['Test PG 3', 'Test PG 1', 'Test PG 5', 'Test PG 2', 'Test PG 4'])
  await expect(cards(page).nth(1)).toContainText('No records yet ₹7,000 a month, 7 min walk')
  await expect(cards(page).nth(2)).toContainText('May be closed. Cost not known, 9 min walk')
  await expect(cards(page).nth(4)).toContainText('Details not checked. ₹6,500 a month, walk not known')
  // Nothing of the row on the water, of Compare or of ratings.
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(/Compare|See this PG|got all of it|Each light|review|rating/i)
  expect(asked.filter((url) => url.includes('FindWide'))).toEqual([])
  await accessible(page)
})

for (const [width, height] of [[390, 700], [360, 640], [412, 780], [320, 700]]) {
  test(`one card fills the screen and the next one looks in, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/pgs')
    await expect(cards(page)).toHaveCount(5)
    const bar = (await page.getByRole('navigation', { name: 'Quick links' }).boundingBox()).y
    const [first, second] = [await cards(page).nth(0).boundingBox(), await cards(page).nth(1).boundingBox()]
    expect(first.y + first.height).toBeLessThan(bar)
    // On the narrowest screens the field takes two lines.
    if (width >= 360) expect(second.y).toBeLessThan(bar)
    // Everything that can be pressed is at least 44 px high and wide, and there is no second main button.
    const small = await page.locator('main :is(a, button):visible').evaluateAll((all) => all.filter((el) => !el.matches('.quiet')).map((el) => [el.textContent, el.getBoundingClientRect()]).filter(([, box]) => box.height < 44 || box.width < 44).map(([words]) => words))
    expect(small).toEqual([])
    expect(await page.locator('main .btn:visible').count()).toBeLessThanOrEqual(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}

test('Back returns to the same card at the same place, with the same choices', async ({ page }) => {
  await page.goto('/pgs?area=Law+Gate')
  await expect(cards(page)).toHaveCount(3)
  await cards(page).nth(2).scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, 60))
  await page.waitForTimeout(100)
  const place = () => cards(page).nth(2).evaluate((el) => Math.round(el.getBoundingClientRect().top))
  const before = await place()
  // Not tap(): that would first scroll the card to a place of its own.
  await card(page, 'Test PG 5').evaluate((el) => el.click())
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 5' })).toBeVisible()
  await page.goBack()
  await expect(title(page)).toHaveText('3 PGs near LPU')
  await expect.poll(place).toBe(before)
  await expect(field(page, 'Anyone, Law Gate, any cost')).toBeAttached()
  // Also when the page of the PG was loaded again, and the list has to come from the server once more.
  await card(page, 'Test PG 5').evaluate((el) => el.click())
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 5' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 5' })).toBeVisible()
  await page.goBack()
  await expect(title(page)).toHaveText('3 PGs near LPU')
  await expect.poll(place).toBe(before)
})

test('one sheet holds every filter and the order, and its button follows at once', async ({ page }) => {
  await page.goto('/pgs')
  await field(page, 'Anyone, both areas, any cost').tap()
  const sheet = sheetOf(page)
  await expect(sheet.getByRole('group')).toHaveCount(4)
  await sheet.getByRole('radio', { name: 'Girls' }).check()
  await expect(sheet.getByRole('button', { name: 'Show 3 PGs' })).toBeVisible()
  await sheet.getByRole('radio', { name: 'Green Valley' }).check()
  await sheet.getByRole('radio', { name: 'Lowest cost' }).check()
  await sheet.getByRole('button', { name: 'Show 2 PGs' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(title(page)).toHaveText('2 PGs near LPU')
  await expect(page.getByText('Lowest cost first')).toBeVisible()
  await expect(cards(page).locator('h2')).toHaveText(['Test PG 4', 'Test PG 2'])
  await expect(page).toHaveURL(/who=girls.*area=Green.*sort=cost/)
  await page.reload()
  await field(page, 'Girls, Green Valley, any cost').tap()
  await sheet.getByRole('button', { name: 'Clear' }).click()
  await expect(sheet.getByRole('radio', { name: 'Shortest walk' })).toBeChecked()
  await sheet.getByRole('button', { name: 'Show 5 PGs' }).click()
  await expect(page).toHaveURL('/pgs')
  // The focus is back where the sheet was opened.
  await expect(field(page, 'Anyone, both areas, any cost')).toBeFocused()
})

test('when nothing fits, it says which choice is in the way, on the page and in the sheet', async ({ page }) => {
  await page.goto('/pgs?area=Law+Gate&max=6500')
  await expect(title(page)).toHaveText('No PG fits both')
  await expect(page.getByText('There are 5 PGs in all')).toBeVisible()
  await expect(page.getByText('The cost is in the way. The lowest that fits is ₹7,000 a month.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show 1 PG in both areas' })).toBeVisible()
  await field(page, 'Anyone, Law Gate, ₹6,500').tap()
  const sheet = sheetOf(page)
  const high = () => sheet.evaluate((el) => el.offsetHeight)
  const before = await high()
  await sheet.getByRole('radio', { name: 'Any', exact: true }).check()
  await expect(sheet.getByRole('button', { name: 'Show 3 PGs' })).toBeVisible()
  // Saying that nothing fits moves nothing.
  expect(await high()).toBe(before)
  await sheet.getByRole('radio', { name: '₹6,500' }).check()
  await sheet.getByRole('button', { name: 'No PG fits. Show 1 PG up to ₹7,000' }).click()
  await expect(title(page)).toHaveText('1 PG near LPU')
  await expect(page).toHaveURL(/max=7000/)
})

test('a name that was searched is one more choice', async ({ page }) => {
  await page.goto('/pgs')
  await page.getByRole('button', { name: 'Search' }).tap()
  await page.getByRole('searchbox', { name: 'PG name' }).fill('pg 2')
  await page.keyboard.press('Enter')
  await expect(title(page)).toHaveText('1 PG near LPU')
  await field(page, '“pg 2”, anyone, both areas, any cost').tap()
  const sheet = sheetOf(page)
  await sheet.getByRole('radio', { name: 'Any name' }).check()
  // It can be chosen again, because it is still there.
  await expect(sheet.getByRole('radio', { name: '“pg 2”' })).toBeAttached()
  await sheet.getByRole('button', { name: 'Show 5 PGs' }).click()
  await expect(page).toHaveURL('/pgs')
})

test('the sky of a card grows into the page of its PG, and nothing stops it halfway', async ({ page }) => {
  await page.goto('/pgs')
  await expect(cards(page)).toHaveCount(5)
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update) => {
      const from = performance.now()
      const moved = start(update)
      moved.ready.then(() => { window.grows = document.getAnimations().some((a) => a.effect?.pseudoElement === '::view-transition-group(pg-glass)') })
      moved.finished.then(() => { window.took = performance.now() - from })
      return moved
    }
  })
  await card(page, 'Test PG 3').evaluate((el) => el.click())
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 3' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.took)).toBeGreaterThan(400)
  expect(await page.evaluate(() => window.grows)).toBe(true)
  await page.goBack()
  await expect(title(page)).toHaveText('5 PGs near LPU')
  // Someone who changes their mind halfway does not have to wait for it.
  await card(page, 'Test PG 3').evaluate((el) => el.click())
  await page.waitForTimeout(150)
  await page.goBack()
  await expect(title(page)).toHaveText('5 PGs near LPU')
})

test('while it loads there is clear glass, and a failed list comes back by itself', async ({ page }) => {
  let broken = true
  let answer
  await page.route(list, async (r) => { await new Promise((done) => { answer = done }); await (broken ? r.fulfill({ status: 500, json: {} }) : r.continue()) })
  await page.goto('/pgs?area=Law+Gate')
  await expect(title(page)).toHaveText('PGs near LPU')
  await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible()
  const timer = setInterval(() => answer?.(), 50)
  await expect(page.getByRole('heading', { name: 'The list did not load' })).toBeVisible()
  await expect(page.getByText('Your choices are kept')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try now' })).toBeVisible()
  broken = false
  await expect(title(page)).toHaveText('3 PGs near LPU', { timeout: 12_000 })
  clearInterval(timer)
})

test('offline, it says from when the list is, and the filters still work', async ({ page, context }) => {
  await page.goto('/pgs')
  await expect(cards(page)).toHaveCount(5)
  await context.setOffline(true)
  await expect(page.getByText(/^No internet\. This list is from \d+:\d\d [ap]m$/)).toBeVisible()
  await field(page, 'Anyone, both areas, any cost').tap()
  await sheetOf(page).getByRole('radio', { name: 'Law Gate' }).check()
  await expect(title(page)).toHaveText('3 PGs near LPU')
  // The order is really the one that it says.
  await sheetOf(page).getByRole('radio', { name: 'Lowest cost' }).check()
  await expect(cards(page).locator('h2')).toHaveText(['Test PG 1', 'Test PG 3', 'Test PG 5'])
  await context.setOffline(false)
  await expect(page.getByText('No internet')).toHaveCount(0)
})

test('with very large text nothing is cut, and nothing lies on anything', async ({ page }) => {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%' }))
  await page.route(list, async (route) => {
    const { pgs } = await (await route.fetch()).json()
    await route.fulfill({ json: { total: 2, pgs: [{ ...pgs[0], name: 'Test PG with a very long name for girls and working women' }, pgs[2]] } })
  })
  await page.goto('/pgs')
  await expect(cards(page)).toHaveCount(2)
  const found = await page.evaluate(() => {
    const rect = (el) => el.getBoundingClientRect()
    return {
      wide: document.documentElement.scrollWidth - window.innerWidth,
      cut: [...document.querySelectorAll('.find-top *, .big-card *')].filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible').length,
      cards: [...document.querySelectorAll('.big-scene')].map((el) => rect(el.querySelector('p')).top - rect(el.querySelector('h2')).bottom),
      search: rect(document.querySelector('.find-search')).left - Math.max(...[...document.querySelectorAll('.find-top h1')].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right })),
    }
  })
  expect(found.wide).toBeLessThanOrEqual(0)
  expect(found.cut).toBe(0)
  expect(found.search).toBeGreaterThanOrEqual(0)
  for (const room of found.cards) expect(room).toBeGreaterThanOrEqual(148)
})

test('an old address with an order that needs ratings still shows the list, and says nothing about ratings', async ({ page }) => {
  await page.goto('/pgs?sort=deposit')
  await expect(title(page)).toHaveText('5 PGs near LPU')
  await expect(page.getByText('Shortest walk first')).toBeVisible()
  await expect(cards(page).first()).toContainText('Test PG 3')
})

test('while the costs are on their way, the sheet does not say that nobody knows them', async ({ page }) => {
  let answer
  await page.route((url) => url.pathname === '/api/pgs' && !url.search.slice(1), async (r) => { await new Promise((done) => { answer = done }); await r.continue() })
  await page.goto('/pgs?area=Law+Gate')
  await expect(title(page)).toHaveText('3 PGs near LPU')
  await field(page, 'Anyone, Law Gate, any cost').tap()
  const sheet = sheetOf(page)
  await expect(sheet.getByRole('radio', { name: 'Any', exact: true })).toBeChecked()
  await expect(sheet.getByText('We do not know what these PGs cost yet.')).toHaveCount(0)
  answer()
  await expect(sheet.getByRole('radio', { name: '₹7,000' })).toBeAttached()
})

test('of 300 PGs only those near the screen are drawn', async ({ page }) => {
  await many(page, 300)
  await page.goto('/pgs')
  await expect(title(page)).toHaveText('300 PGs near LPU')
  const drawn = () => page.locator('.big-pic canvas').evaluateAll((all) => all.filter((c) => c.width > 1).length)
  await expect.poll(drawn).toBeGreaterThan(1)
  expect(await drawn()).toBeLessThan(10)
})

test('the Tab key shows a dark edge around the whole card', async ({ page }) => {
  await page.goto('/pgs')
  await expect(cards(page)).toHaveCount(5)
  await field(page, 'Anyone, both areas, any cost').focus()
  await page.keyboard.press('Tab')
  await expect(card(page, 'Test PG 3')).toBeFocused()
  await expect(card(page, 'Test PG 3')).toHaveCSS('box-shadow', 'rgb(18, 22, 29) 0px 0px 0px 4px')
  // The page moves so that nothing of the edge is under the bar.
  const box = await card(page, 'Test PG 3').boundingBox()
  expect(box.y).toBeGreaterThan(0)
})

test.describe('Compare', () => {
  test('says how many are missing: one more, because two fit', async ({ page }) => {
    await page.goto('/compare')
    await page.getByRole('button', { name: 'Choose PGs' }).tap()
    const sheet = page.getByRole('dialog', { name: 'Which PGs?' })
    await expect(sheet.getByText('Pick two')).toBeVisible()
    await sheet.getByRole('button', { name: 'Compare Test PG 1' }).tap()
    await expect(sheet.getByText('Pick one more')).toBeVisible()
  })

  test('puts two PGs beside each other, one question in each row, and a sheet to choose them', async ({ page }) => {
    await page.goto('/compare')
    await expect(page.getByText('Choose two PGs, and see them side by side.')).toBeVisible()
    await page.getByRole('button', { name: 'Choose PGs' }).tap()
    const sheet = page.getByRole('dialog', { name: 'Which PGs?' })
    const pick = (n) => sheet.getByRole('button', { name: `Compare Test PG ${n}` })
    await pick(1).tap()
    await pick(2).tap()
    // There is room for two. A third one takes the place of the first, which the sheet says, and which can be undone there.
    await pick(3).tap()
    await expect(pick(1)).toHaveAttribute('aria-pressed', 'false')
    await expect(sheet.getByText('You can compare 2 PGs. Test PG 1 is out.')).toBeVisible()
    await sheet.getByRole('button', { name: 'Undo' }).tap()
    await expect(pick(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(pick(3)).toHaveAttribute('aria-pressed', 'false')
    await expect(sheet.getByText('Test PG 1 is out.')).toHaveCount(0)
    await pick(3).tap()
    await sheet.getByRole('button', { name: 'Compare 2 PGs' }).tap()
    await expect(title(page)).toHaveText('Compare 2 PGs')
    await expect(page.getByRole('row', { name: /^On foot to LPU/ })).toContainText('5 min Nearest')
    const cells = await page.getByRole('row', { name: /^Deposit / }).getByRole('cell').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().left))
    const names = await page.locator('.compare-names h2').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().left))
    expect(cells).toEqual(names)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await expect(page.locator('main')).not.toContainText(/rating|review|got all of it/i)
    await accessible(page)
  })
})

// An iPhone does not make the page smaller for its keyboard: it slides the page up behind it, and tells only visualViewport. No test browser has that keyboard, so this says the same numbers.
const keyboard = (page, height, offsetTop) => page.evaluate((now) => {
  for (const [name, value] of Object.entries(now)) Object.defineProperty(window.visualViewport, name, { configurable: true, value })
  window.visualViewport.dispatchEvent(new Event('resize'))
}, { height, offsetTop })

test('the search field stays in sight above the keyboard of an iPhone', async ({ page }) => {
  await page.goto('/pgs')
  // Safari slides the page to where the field is at the moment it gets the focus. So it must already be in its place.
  await page.evaluate(() => document.addEventListener('focusin', (e) => { if (e.target.type === 'search') window.stood = e.target.getBoundingClientRect().bottom }))
  await page.getByRole('button', { name: 'Search' }).tap()
  const field = page.getByRole('searchbox', { name: 'PG name' })
  await expect(field).toBeFocused()
  expect(await page.evaluate(() => window.stood)).toBeLessThan(120)

  const search = page.getByRole('dialog', { name: 'Find a PG by name' })
  const edges = () => search.evaluate((el) => { const { top, bottom } = el.getBoundingClientRect(); return [Math.round(top), Math.round(bottom)] })
  await keyboard(page, 380, 290)
  await expect.poll(edges).toEqual([290, 670])
  await field.fill('pg')
  await expect(search.getByRole('link', { name: /Test PG 5/ })).toBeAttached()
  expect((await field.boundingBox()).y).toBeGreaterThan(290)
  // iOS 26 forgets to slide the last few pixels back when the keyboard has gone.
  await keyboard(page, 700, 24)
  await expect.poll(edges).toEqual([0, 700])
})

test('a sheet from the bottom is never higher than the room above the keyboard', async ({ page }) => {
  await page.goto('/pgs')
  await field(page, 'Anyone, both areas, any cost').tap()
  await keyboard(page, 380, 320)
  await expect.poll(() => sheetOf(page).evaluate((el) => { const { top, bottom } = el.getBoundingClientRect(); return top >= 320 && bottom <= 700 })).toBe(true)
})

test('Search fades away in its place, and only a finger sends it off below', async ({ page }) => {
  await page.goto('/pgs')
  const search = page.getByRole('dialog', { name: 'Find a PG by name' })
  const open = async () => {
    await page.getByRole('button', { name: 'Search' }).tap()
    await expect(search).toHaveCSS('opacity', '1')
    await search.evaluate((el) => { window.ran = []; el.addEventListener('transitionrun', (e) => { if (e.target === el && !e.pseudoElement && /^(opacity|transform)$/.test(e.propertyName)) window.ran.push(e.propertyName) }) })
  }
  await open()
  await page.keyboard.press('Escape')
  await expect(search).toHaveCount(0)
  expect(await page.evaluate(() => [...new Set(window.ran)])).toEqual(['opacity'])

  await open()
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 150, y }] })
  await touch('touchStart', 12)
  for (let y = 12; y <= 132; y += 40) await touch('touchMove', y)
  await touch('touchEnd')
  await expect(search).toHaveCount(0)
  expect(await page.evaluate(() => [...new Set(window.ran)])).toEqual(['transform'])
})
