import { expect, test } from '@playwright/test'
import { accessible, fitsEverywhere, newStudent } from './helpers.js'

// How many screens someone has scrolled, see SCENES in client/src/lib/home.js.
const goTo = (page, at) => page.evaluate((at) => window.scrollTo(0, at * window.innerHeight), at)
const scene = (page, i) => page.locator(`.home-${i}`)

test('the landing page fits every screen, and can be read by everyone', async ({ page }) => { await fitsEverywhere(page, '/') })

test('it opens the site, says how many PGs are lit, and leads to the start and to the list', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/^Get your PG deposit back/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your deposit should come back')
  const { total } = await page.evaluate(() => fetch('/api/pgs').then((r) => r.json()))
  await expect(page.getByText(`Not one of ${total} is lit yet.`)).toBeVisible()
  // Few words on the first screen. The list waits at the end, and Search is always there.
  await expect(scene(page, 0).getByRole('link')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Search' })).toBeVisible()
  await goTo(page, 8.1)
  await scene(page, 6).getByRole('link', { name: 'See all PGs' }).click()
  await expect(page).toHaveURL('/pgs')
  await page.getByRole('link', { name: 'Amanat', exact: true }).click()
  await expect(page).toHaveURL('/')
  await scene(page, 0).getByRole('link', { name: 'Start my record' }).click()
  await expect(page).toHaveURL('/signin')
})

test('the scroll goes from night to morning, one scene at a time, and back', async ({ page }) => {
  await page.goto('/')
  const seen = () => page.locator('.home-scene').evaluateAll((all) => all.flatMap((el, i) => (Number(getComputedStyle(el).opacity) > 0.9 ? [i] : [])))
  for (const [at, i] of [[0, 0], [1.35, 1], [2.35, 2], [3.4, 3], [4.6, 4], [6.6, 5], [8.1, 6], [2.35, 2], [0, 0]]) {
    await goTo(page, at)
    await expect.poll(seen, { message: `${at}` }).toEqual([i])
  }
  for (const [at, words] of [[4.1, 'The day you move in'], [4.4, 'Every month'], [4.9, 'The last day'], [5.6, 'After you leave']]) {
    await goTo(page, at)
    await expect(scene(page, 4).locator('li.now')).toContainText(words)
  }
  // The lights of the last scene are made up, and it says so.
  await goTo(page, 6.6)
  await expect(page.locator('.home-kinds')).toHaveCSS('opacity', '1')
  await expect(scene(page, 5)).toContainText('This is an example.')
  await goTo(page, 8.1)
  await expect(scene(page, 6)).toContainText('These lights are made up.')
})

test('the amount that someone types stands on their glass, and never leaves the page', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const sent = []
  page.on('request', (r) => sent.push(r.url() + (r.postData() ?? '')))
  await goTo(page, 2.35)
  await page.getByLabel('How much deposit did you pay?').fill('12a500')
  await expect(page.locator('.home-amount')).toHaveCSS('opacity', '1')
  await expect(page.locator('.home-amount').locator('i')).toHaveText('₹12,500')
  expect(sent.filter((s) => /12,?500/.test(s))).toEqual([])
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toMatch(/12,?500/)
})

test('the Tab key brings the scene that it reaches onto the screen', async ({ page }) => {
  await page.goto('/')
  await scene(page, 0).getByRole('button', { name: 'See how it works' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('How much deposit did you pay?')).toBeFocused()
  await expect(scene(page, 2)).toHaveCSS('opacity', '1')
  await page.keyboard.press('Tab')
  await expect(scene(page, 6).getByRole('link', { name: 'Start my record' })).toBeFocused()
  await expect(scene(page, 6)).toHaveCSS('opacity', '1')
})

test('a key and a finger move the picture at once, only a wheel lets it glide', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  // How many pictures pass until the words of a scene can be read.
  const passed = (i) => page.evaluate((i) => new Promise((done) => { const el = document.querySelector(`.home-${i}`); let n = 0; const look = () => (Number(getComputedStyle(el).opacity) === 1 ? done(n) : n++ > 120 ? done('never') : requestAnimationFrame(look)); look() }), i)
  await scene(page, 0).getByRole('button', { name: 'See how it works' }).focus()
  await page.keyboard.press('Enter')
  expect(await passed(1)).toBeLessThan(6)
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('How much deposit did you pay?')).toBeFocused()
  expect(await passed(2)).toBeLessThan(6)
  await page.evaluate(() => { window.dispatchEvent(new Event('touchstart')); window.scrollTo(0, 0) })
  expect(await passed(0)).toBeLessThan(6)
  await page.evaluate(() => { window.dispatchEvent(new Event('wheel')); window.scrollTo(0, innerHeight * 1.35) })
  expect(await passed(1)).toBeGreaterThan(5)
})

test('a name keeps its words until it has faded', async ({ page }) => {
  await page.goto('/')
  const name = page.locator('.home-name')
  await expect(name).toHaveClass(/ on/)
  const words = await name.innerText()
  await page.mouse.move(700, 100)
  await expect(name).toHaveCSS('opacity', '0')
  expect(await name.textContent()).toBe(words)
})

test('the mouse is a lamp: the glass under it says its name and opens its PG', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/is lit yet/)).toBeVisible()
  const name = page.locator('.home-name')
  // Along the row of glass until one answers.
  await expect(async () => {
    for (const x of [1050, 1130, 1210, 1290, 1370]) { await page.mouse.move(x, 670, { steps: 2 }); await page.waitForTimeout(250); if (await name.evaluate((el) => el.classList.contains('on'))) return }
    throw new Error('no name')
  }).toPass()
  const pg = await name.innerText()
  await name.locator('a').click()
  await expect(page.getByRole('heading', { level: 1, name: pg.trim() })).toBeVisible()
})

test('a student who is signed in goes on to their deposit', async ({ page }) => {
  await newStudent(page)
  await page.goto('/')
  await scene(page, 0).getByRole('link', { name: 'Open my deposit' }).click()
  await expect(page).toHaveURL(/\/me/)
})

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('all scenes stand below each other, nothing hangs on the scroll, and every moment can be read', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.home-scene')).toHaveCount(7)
    for (const words of ['A deposit is still your money', 'This light is yours', 'Without proof, it is only your word', 'Proof fills it, step by step', 'Your result is one light', 'Then nobody pays in the dark']) await expect(page.getByRole('heading', { name: words })).toBeVisible()
    await expect(page.locator('.home-moments li')).toHaveCount(4)
    for (const li of await page.locator('.home-moments li').all()) await expect(li).toHaveCSS('opacity', '1')
    expect(await page.locator('.home-deep').count()).toBe(0)
    await accessible(page, { resize: false })
  })
})

test('the picture rests when nobody touches it, and soon after the mouse stops', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.home-name.on')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(500)
  const drawn = () => page.evaluate(() => new Promise((done) => {
    const { prototype } = CanvasRenderingContext2D, real = prototype.fillRect
    let n = 0
    prototype.fillRect = function (...args) { n++; return real.apply(this, args) }
    setTimeout(() => { prototype.fillRect = real; done(n) }, 1000)
  }))
  expect(await drawn()).toBe(0)
  await page.mouse.move(700, 670)
  await page.waitForTimeout(2000)
  expect(await drawn()).toBe(0)
})

test('“See how it works” goes one scene on, and a phone has no bar over the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('.dock')).toHaveCount(0)
  await page.getByRole('button', { name: 'See how it works' }).click()
  await expect(scene(page, 1)).toHaveCSS('opacity', '1')
  await page.goto('/pgs')
  await expect(page.locator('.dock')).toBeVisible()
})

test('in a low window the scenes stand below each other, and no words lie over other words', async ({ page }) => {
  for (const [width, height] of [[1280, 600], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.locator('.home.moves')).toHaveCount(0)
    const over = await page.locator('.home-say, .home-low').evaluateAll((all) => {
      const boxes = all.map((el) => el.getBoundingClientRect())
      return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length
    })
    expect(over).toBe(0)
  }
})

test('the name that is there from the start never hangs over the edge', async ({ page }) => {
  for (const width of [320, 360, 390, 412, 820]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await expect(page.locator('.home-name.on')).toBeVisible()
    await expect.poll(() => page.locator('.home-name').evaluate((el) => { const { left, right } = el.getBoundingClientRect(); return left >= 0 && right <= innerWidth }), { message: `${width}` }).toBe(true)
  }
})

test('on a phone the first screen has room: below the header, around the glass, and the button at the bottom', async ({ page }) => {
  // As high as phones are beside the bars of their browser.
  for (const [width, height] of [[360, 612], [360, 660], [390, 664], [412, 760], [430, 850]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByText(/is lit yet/)).toBeVisible()
    const box = (what) => page.locator(what).evaluate((el) => { const { top, bottom, left, right } = el.getBoundingClientRect(); return { top, bottom, left, right } })
    const [logo, title, text, line, acts, name] = await Promise.all(['.logo', '.home-0 h1', '.home-0 .home-say>p', '.home-low', '.home-0 .home-acts', '.home-name'].map(box))
    const at = `${width} x ${height}`
    expect(title.top - logo.bottom, at).toBeGreaterThan(40)
    expect(name.top - text.bottom, at).toBeGreaterThan(120)
    expect(line.top, at).toBeGreaterThan(name.bottom)
    expect(acts.top - line.bottom, at).toBeGreaterThan(10)
    expect(acts.bottom - acts.top, at).toBeLessThan(60)
    expect(height - acts.bottom, at).toBeGreaterThan(12)
    // Everything keeps the same two edges.
    for (const one of [text, line, acts]) expect(Math.abs(one.left - 20), at).toBeLessThan(1)
    expect(name.right, at).toBeLessThanOrEqual(width - 19.5)
    expect(name.left, at).toBeGreaterThan(19.5)
  }
})

test('the headline of the first screen stands on two lines, from a small tablet to a wide screen', async ({ page }) => {
  for (const width of [768, 820, 900, 1024, 1040, 1041, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    const lines = await page.getByRole('heading', { level: 1 }).evaluate((el) => Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight)))
    expect(lines, `${width}`).toBe(2)
  }
})
