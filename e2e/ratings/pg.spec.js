import { expect, test } from '@playwright/test'
import { newStudent, pgNamed } from '../helpers.js'

const PGS = ['Test PG 1', 'Test PG 2', 'Test PG 3', 'Test PG 4', 'Test PG 5']
const open = async (page, name = 'Test PG 1', hash = '') => {
  await page.goto(`/pgs/${await pgNamed(page, name)}${hash}`)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.locator('#rules')).toBeVisible()
}
const lights = (page) => page.getByRole('slider', { name: 'One student after another' })
// The names stand on the sky first, and then in the bar. The ones that rest cannot be reached.
const names = (page) => page.locator('.pg-names')

test('every pane tells its student, by keyboard, mouse and finger', async ({ page }) => {
  await open(page)
  await lights(page).press('Home')
  await expect(lights(page)).toHaveAttribute('aria-valuetext', '₹14,000 back after 20 days. This student left in 2026')
  await lights(page).press('End')
  await expect(lights(page)).toHaveAttribute('aria-valuetext', 'None of ₹14,000 came back. This student left in 2026')
  for (let i = 0; i < 2; i++) await lights(page).press('ArrowLeft')
  await expect(lights(page)).toHaveAttribute('aria-valuetext', '₹7,000 of ₹14,000 came back. This student left in 2026')
  const box = await page.locator('.panes').boundingBox()
  await page.mouse.move(box.x + box.width - 6, box.y + 40)
  await expect(page.locator('.pg-one')).toContainText('None of ₹14,000 came back')
})

test('below 5 cases it shows counts, and never a single student', async ({ page }) => {
  await open(page, 'Test PG 3')
  await expect(page.getByRole('heading', { level: 2, name: '3 of 4 got all of it back' })).toBeVisible()
  await expect(lights(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'About these numbers' }).click()
  await expect(page.getByRole('dialog')).toContainText('No rating yet. It needs 5 cases.')
  await expect(page.getByRole('dialog').getByRole('table')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await open(page, 'Test PG 4')
  await expect(page.getByRole('heading', { level: 2, name: 'Not enough records yet' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lived here? Add yours' })).toBeVisible()
})

for (const [width, height] of [[1440, 900], [1366, 768], [820, 1180]]) {
  test(`touching a pane moves nothing, and the next heading is in view, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const name of PGS) {
      await open(page, name)
      const places = () => page.evaluate(() => {
        const all = [...document.querySelectorAll('.pg-first .glass, .pg-first :is(a, button), .pg-facts')].filter((el) => el.offsetParent)
        return all.map((el) => { const { x, y, width: w } = el.getBoundingClientRect(); return [el.textContent.slice(0, 20), Math.round(x), Math.round(y), Math.round(w)] })
      })
      const heading = await page.getByRole('heading', { name: 'What will I really pay each month?' }).boundingBox()
      expect([name, heading.y + heading.height < height]).toEqual([name, true])
      const panes = page.locator('.panes')
      if (!(await panes.count())) continue
      const before = await places()
      const box = await panes.boundingBox()
      for (const at of [0.01, 0.5, 0.99]) {
        await page.mouse.move(box.x + box.width * at, box.y + 30)
        await page.mouse.down()
        await page.mouse.up()
        await expect(page.locator('.panes .one.on')).toBeVisible()
        expect([name, at, ...await places()]).toEqual([name, at, ...before])
        const line = await page.locator('.pg-one, .pg-says').boundingBox()
        expect([name, at, line.x >= 0, line.x + line.width <= width]).toEqual([name, at, true, true])
      }
    }
  })
}

test('the names of the sections lead there, move the focus, and Back returns', async ({ page }) => {
  await open(page)
  await names(page).getByRole('link', { name: 'Reviews' }).click()
  await expect(page).toHaveURL(/#reviews$/)
  await expect(page.locator('#reviews')).toBeFocused()
  const bar = page.locator('.pg-bar')
  await expect(bar).toBeVisible()
  await expect(bar.getByRole('link', { name: 'Reviews' })).toHaveAttribute('aria-current', 'location')
  // Nothing hides under the bar.
  const under = async (id) => (await page.locator(`${id} h2`).boundingBox()).y - (await bar.boundingBox()).height
  await expect.poll(() => under('#reviews')).toBeGreaterThan(8)
  await expect.poll(() => under('#reviews')).toBeLessThan(60)
  await expect(names(page)).toHaveAttribute('inert')
  await bar.getByRole('link', { name: 'Questions' }).click()
  await expect(bar.getByRole('link', { name: 'Questions' })).toHaveAttribute('aria-current', 'location')
  await page.goBack()
  await expect(page).toHaveURL(/#reviews$/)
  await expect(bar.getByRole('link', { name: 'Reviews' })).toHaveAttribute('aria-current', 'location')
  await page.goBack()
  await expect(bar).toBeHidden()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('an address with a section opens there, and scrolling marks where someone reads', async ({ page }) => {
  await open(page, 'Test PG 1', '#reviews')
  const bar = page.locator('.pg-bar')
  await expect(bar.getByRole('link', { name: 'Reviews' })).toHaveAttribute('aria-current', 'location')
  await expect.poll(async () => (await page.locator('#reviews h2').boundingBox()).y).toBeLessThan(160)
  await page.mouse.move(400, 500)
  await page.mouse.wheel(0, 5000)
  await expect(bar.getByRole('link', { name: 'Questions' })).toHaveAttribute('aria-current', 'location')
  await page.mouse.wheel(0, -9000)
  await expect(names(page).getByRole('link', { name: 'Deposit' })).toHaveAttribute('aria-current', 'location')
})

test('only one main button of the white page leads at a time', async ({ page }) => {
  await open(page)
  const box = page.getByRole('complementary', { name: 'Before you pay' }).getByRole('link', { name: 'I’m moving in' })
  await expect(box).toHaveAttribute('href', /\/me\/start\?pg=/)
  await page.mouse.move(400, 500)
  await page.mouse.wheel(0, 1000)
  await expect(page.locator('.pg-bar').getByRole('link', { name: 'I’m moving in' })).toBeVisible()
  await expect(box).toHaveCount(0)
})

test('two reviews come first, and the others on request', async ({ page }) => {
  await open(page)
  const reviews = page.locator('#reviews .voices > li')
  await expect(page.locator('#reviews')).toContainText('3.8out of 5, from 4 students who proved that they lived there')
  await expect(reviews).toHaveCount(2)
  await page.getByRole('button', { name: 'Read all 4 reviews' }).click()
  await expect(reviews).toHaveCount(4)
  await expect(reviews.nth(2)).toBeFocused()
  await expect(page.getByRole('link', { name: 'Write a review' }).first()).toHaveAttribute('href', /\/review$/)
})

for (const [width, height] of [[1440, 900], [820, 1180], [390, 700]]) {
  test(`the picture from the list grows to its end, also when the whole PG arrives in between, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/pgs')
    const card = page.locator('.card h3 a, a.big-scene').filter({ hasText: 'Test PG 1' })
    await expect(card).toBeVisible()
    let arrive
    await page.route('**/api/pgs/*', (r) => { arrive = () => r.continue() })
    await page.evaluate(() => {
      const start = document.startViewTransition.bind(document)
      document.startViewTransition = (update) => {
        const move = start(update)
        window.moving = move.ready.then(() => performance.now())
        window.took = Promise.all([window.moving, move.finished]).then(([from]) => performance.now() - from)
        return move
      }
    })
    await card.click()
    await page.waitForFunction(() => window.moving)
    await page.evaluate(async () => { await window.moving; window.glass = document.querySelector('.glass'); await new Promise((r) => setTimeout(r, 100)) })
    expect(await page.evaluate(() => window.glass.isConnected)).toBe(true)
    arrive()
    await expect(page.locator('#rules')).toBeVisible()
    // A browser ends the movement at once when the picture leaves the page. Whole, it takes 0.45 s.
    expect(await page.evaluate(() => window.took)).toBeGreaterThan(400)
    expect(await page.evaluate(() => window.glass.isConnected)).toBe(true)
  })
}

test('going from one PG to another never shows the lights of the first', async ({ page }) => {
  await open(page)
  const said = page.locator('.pg-first .glass').getByRole('img')
  await expect(said).toHaveAttribute('aria-label', '7 on time, 2 late, 1 in part, 2 nothing')
  // Every picture that stands beside the name of the second PG, also one that stays for a single frame.
  await page.evaluate(() => {
    window.seen = []
    const look = () => {
      if (document.querySelector('.pg-first h1')?.textContent === 'Test PG 5') window.seen.push(document.querySelector('.pg-first .glass [role=img]')?.getAttribute('aria-label') ?? 'none')
      requestAnimationFrame(look)
    }
    look()
  })
  await page.route('**/api/pgs/*', async (r) => { await new Promise((go) => setTimeout(go, 300)); await r.continue() })
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('searchbox', { name: 'PG name' }).fill('pg 5')
  await page.getByRole('dialog').getByRole('link', { name: /^Test PG 5/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 5' })).toBeVisible()
  await expect(page.locator('#rules')).toBeVisible()
  expect(await page.evaluate(() => [...new Set(window.seen)])).toEqual(['none'])
})

// Someone comes back to this tab after a minute, and the server has a fault just then.
async function comeBack(page) {
  let asked = 0
  await page.route('**/api/pgs/*', (r) => { asked++; return r.fulfill({ status: 500, json: {} }) })
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 60_000; document.dispatchEvent(new Event('visibilitychange', { bubbles: true })) })
  // It asks again once by itself. After that the refresh has failed.
  await expect.poll(() => asked, { timeout: 10_000 }).toBe(2)
  await page.waitForTimeout(200)
}

test('a refresh that fails takes nothing away: the sections stay, and so does a question that is being typed', async ({ page }) => {
  await newStudent(page)
  await open(page)
  await page.getByRole('button', { name: 'Ask a question' }).click()
  const typed = page.getByRole('dialog').getByLabel('Your question')
  await typed.fill('Test question: is there a lift?')
  await comeBack(page)
  await expect(typed).toHaveValue('Test question: is there a lift?')
  await page.keyboard.press('Escape')
  for (const id of ['cost', 'reviews', 'rules', 'questions']) await expect(page.locator(`#${id}`)).toBeVisible()
})

test('a refresh that fails on a phone leaves an open sheet open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await open(page)
  await page.getByRole('button', { name: 'Read all 4 reviews' }).click()
  await comeBack(page)
  await expect(page.getByRole('dialog', { name: 'What is it like to live there?' }).locator('.voices > li')).toHaveCount(4)
  await page.keyboard.press('Escape')
  await expect(page.locator('#rules')).toBeVisible()
})

test('all deposits are offered only once they are there', async ({ page }) => {
  await page.goto('/pgs')
  let arrive
  await page.route('**/api/pgs/*', (r) => { arrive = () => r.continue() })
  await page.locator('.card h3 a').filter({ hasText: 'Test PG 1' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 1' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'About these numbers' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^See all/ })).toHaveCount(0)
  arrive()
  await page.getByRole('button', { name: 'See all 12 deposits' }).click()
  await expect(page.getByRole('dialog').locator('tbody tr')).toHaveCount(12)
})
