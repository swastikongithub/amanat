import { expect, test } from '@playwright/test'
import { accessible, addStay, newOwner, newStudent, otherStudent, signIn } from './helpers.js'

const tour = (page) => page.getByRole('complementary', { name: 'A short tour' })
const someoneNew = (page) => newStudent(page, { tour: true })
// While something still slides in, Playwright scrolls the page and tries again. A person does not.
const still = (page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.transitionProperty).map((a) => a.finished.catch(() => {}))).then(() => {}))
const press = async (page, name) => { await expect(tour(page)).toBeVisible(); await still(page); await tour(page).getByRole('button', { name, exact: true }).click() }
const lit = async (page) => { await still(page); return page.locator('[data-tour]:visible').evaluateAll((all) => all.filter((el) => getComputedStyle(el).color === 'rgb(255, 230, 190)').map((el) => el.dataset.tour)) }
const boxOf = (place) => place.evaluate((el) => { const { left, top, right, bottom } = el.getBoundingClientRect(); return { left: Math.round(left), top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom) } })
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top

const LONG = ['rent', 'proof', 'leaving', 'find', 'settings']
const SHORT = ['deposit', 'find', 'settings']
const WALKS = {
  computer: [{ width: 1440, height: 900 }, LONG],
  laptop: [{ width: 1366, height: 768 }, LONG],
  'small laptop': [{ width: 1200, height: 700 }, LONG],
  tablet: [{ width: 820, height: 1100 }, LONG],
  phone: [{ width: 390, height: 700 }, SHORT],
  'small phone': [{ width: 360, height: 640 }, SHORT],
}
for (const [name, [viewport, steps]] of Object.entries(WALKS)) {
  test(`asks first, then lights up one thing after the other and never covers it, on a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await someoneNew(page)
    await addStay(page, { deposit: 14000000 })
    await page.goto('/me')
    await expect(tour(page).getByRole('heading')).toHaveText('See what each part does')
    expect(await lit(page)).toEqual([])
    // The amount can be read all the time.
    const amount = await page.locator('.dep-big').evaluate((el) => { const words = document.createRange(); words.selectNodeContents(el); const { left, top, right, bottom } = words.getBoundingClientRect(); return { left, top, right, bottom } })
    expect(apart(amount, await boxOf(tour(page)))).toBe(true)
    await press(page, 'Show me around')
    const next = tour(page).locator('.btn')
    let stood
    for (const [i, step] of steps.entries()) {
      await expect(tour(page)).toContainText(`${i + 1} of ${steps.length}`)
      expect(new Set(await lit(page))).toEqual(new Set([step]))
      const box = await boxOf(tour(page))
      for (const thing of await page.locator(`[data-tour=${step}]:visible`).all()) {
        const one = await boxOf(thing)
        expect(apart(one, box) && one.top >= 0 && one.bottom <= viewport.height).toBe(true)
      }
      // The button for the next step waits under the same finger.
      const { top, bottom } = await boxOf(next)
      stood ??= { top, bottom }
      expect({ top, bottom }).toEqual(stood)
      await next.click()
    }
    await expect(tour(page)).toBeHidden()
    expect(await lit(page)).toEqual([])
    await expect(page.locator('#main')).toBeFocused()
  })
}

test('comes once for each person: not after a reload, and not on another phone', async ({ page, browser }) => {
  const who = await someoneNew(page)
  await page.goto('/me')
  await expect(tour(page)).toBeVisible()
  await expect.poll(async () => (await (await page.request.get('/api/me')).json()).user.toured).toBe(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
  await expect(tour(page)).toHaveCount(0)
  const phone = await (await browser.newContext()).newPage()
  await signIn(phone, who, { tour: true })
  await phone.goto('/me')
  await expect(phone.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
  await expect(tour(phone)).toHaveCount(0)
  // The next person on this computer is somebody else.
  await signIn(page, otherStudent(), { tour: true })
  await page.goto('/me')
  await expect(tour(page)).toBeVisible()
})

test('never shows to a visitor, on the landing page, on a form or to an owner', async ({ page }) => {
  await page.goto('/pgs')
  await expect(page.getByRole('heading', { name: 'All 5 PGs' })).toBeVisible()
  await expect(tour(page)).toHaveCount(0)
  await someoneNew(page)
  for (const path of ['/', '/me/start', '/help']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expect(tour(page)).toHaveCount(0)
  }
  // None of that counted as seen.
  await page.goto('/me')
  await expect(tour(page)).toBeVisible()
})

test('an owner has pages of their own, and no tour', async ({ page }) => {
  await newOwner(page)
  await page.route('**/api/me', async (r) => { const res = await r.fetch(), me = await res.json(); await r.fulfill({ response: res, json: { ...me, user: { ...me.user, toured: false } } }) })
  await page.goto('/me')
  await expect(page.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
  await expect(tour(page)).toHaveCount(0)
})

test('asks on Find a PG too, and goes to My deposit from there', async ({ page }) => {
  await someoneNew(page)
  await page.goto('/pgs')
  await press(page, 'Show me around')
  await expect(page).toHaveURL('/me')
  await expect(tour(page)).toContainText('1 of 5')
  await expect.poll(() => lit(page)).toEqual(['rent'])
})

test('"Not now" ends it, also when someone comes back from another page', async ({ page }) => {
  await someoneNew(page)
  await page.goto('/me')
  await press(page, 'Not now')
  await expect(tour(page)).toBeHidden()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Compare' }).click()
  await expect(page).toHaveURL('/compare')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
  await expect(tour(page)).toBeHidden()
})

test('the page can be used meanwhile, and the tour waits at its step', async ({ page }) => {
  await someoneNew(page)
  await addStay(page)
  await page.goto('/me')
  await press(page, 'Show me around')
  await press(page, 'Next: Proof')
  await page.getByRole('link', { name: 'Room photos', exact: true }).click()
  await expect(page).toHaveURL('/me/photos')
  await expect(tour(page)).toBeHidden()
  await page.goBack()
  await expect(tour(page)).toContainText('2 of 5')
  await press(page, 'Back')
  await expect(tour(page)).toContainText('1 of 5')
})

test('without a record it ends with the start of one', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await someoneNew(page)
  await page.goto('/me')
  for (const name of ['Show me around', 'Next: other PGs', 'Next: Settings', 'Start my record']) await press(page, name)
  await expect(page).toHaveURL('/me/start')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
  await expect(tour(page)).toBeHidden()
})

test('Settings shows it again when someone asks', async ({ page }) => {
  await newStudent(page)
  await page.goto('/me/settings')
  await page.getByRole('link', { name: 'See the tour' }).click()
  await expect(page).toHaveURL('/me')
  await expect(tour(page)).toContainText('1 of 5')
})

test('works with the keyboard only, and Escape closes it', async ({ page }) => {
  await someoneNew(page)
  await page.goto('/me')
  await expect(tour(page)).toBeVisible()
  await tour(page).getByRole('button', { name: 'Show me around' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(tour(page)).toContainText('2 of 5')
  await expect(tour(page).getByRole('button', { name: 'Next: Leaving' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(tour(page)).toBeHidden()
  await expect(page.locator('#main')).toBeFocused()
})

for (const width of [320, 390, 820, 1440]) {
  test(`fits and is accessible at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await someoneNew(page)
    await page.goto('/me')
    await press(page, 'Show me around')
    await expect(tour(page)).toContainText('1 of')
    await still(page)
    expect(await tour(page).evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0])
    const small = await tour(page).getByRole('button').evaluateAll((all) => all.filter((el) => el.offsetHeight < 44 || el.offsetWidth < 44).map((el) => el.textContent))
    expect(small).toEqual([])
    await accessible(page, { resize: false })
  })
}

test('can be read and closed in a very low window', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 })
  await someoneNew(page)
  await page.goto('/me')
  await press(page, 'Show me around')
  await tour(page).getByRole('button', { name: 'Close the tour' }).click()
  await expect(tour(page)).toBeHidden()
})

test('quick clicks end at the step of the last one, and a click goes through a tour that is leaving', async ({ page }) => {
  await someoneNew(page)
  await page.goto('/me')
  await expect(tour(page)).toBeVisible()
  const next = tour(page).locator('.btn')
  await next.evaluate(async (el) => { for (let i = 0; i < 4; i++) { el.click(); await new Promise((r) => setTimeout(r, 60)) } })
  await expect(tour(page)).toContainText('4 of 5')
  expect(await lit(page)).toEqual(['find', 'find'])
  const { left, top } = await boxOf(next)
  const under = await next.evaluate((el, [x, y]) => { el.closest('.tour').querySelector('.shut').click(); return new Promise((r) => requestAnimationFrame(() => r(!!document.elementFromPoint(x, y).closest('.tour')))) }, [left + 20, top + 20])
  expect(under).toBe(false)
})

// What the tour looks like in every frame of the next moments, while `act` happens.
const watch = (page, act, ms = 900) => page.evaluate(async ([act, ms]) => {
  const el = document.querySelector('.tour'), seen = [], from = performance.now()
  el.querySelector(act).click()
  while (performance.now() - from < ms) { await new Promise(requestAnimationFrame); const now = getComputedStyle(document.querySelector('.tour')); const { left, top } = document.querySelector('.tour').getBoundingClientRect(); seen.push({ opacity: Number(now.opacity), transform: now.transform, visibility: now.visibility, place: `${Math.round(left)} ${Math.round(top)}` }) }
  return seen
}, [act, ms])

for (const width of [390, 820, 1024, 1180, 1440]) {
  test(`stays where it is on the way from Find a PG to My deposit, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await someoneNew(page)
    await page.goto('/pgs')
    await expect(tour(page)).toBeVisible()
    await still(page)
    const frames = await watch(page, '.btn')
    await expect(page).toHaveURL('/me')
    expect(frames.length).toBeGreaterThan(10)
    expect(frames.filter((f) => f.opacity < 1 || f.transform !== 'none' || f.visibility !== 'visible')).toEqual([])
    expect(new Set(frames.map((f) => f.place)).size).toBe(1)
  })
}

for (const [path, address] of [['/me', '**/api/stays'], ['/pgs', '**/api/pgs?*']]) {
  test(`waits for the page on slow internet: ${path}`, async ({ page }) => {
    await someoneNew(page)
    let answer
    const held = new Promise((go) => { answer = go })
    await page.route(address, async (r) => { await held; await r.continue() })
    await page.goto(path)
    await page.waitForTimeout(1500)
    await expect(tour(page)).toHaveCount(0)
    expect((await (await page.request.get('/api/me')).json()).user.toured).toBe(false)
    answer()
    await expect(tour(page)).toBeVisible()
  })
}

test('with reduced motion the words and the lights fade too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await someoneNew(page)
  await page.goto('/me')
  await expect(tour(page)).toBeVisible()
  await still(page)
  const seen = await page.evaluate(async () => {
    const out = []
    document.querySelector('.tour .btn').click()
    for (let i = 0; i < 20; i++) { await new Promise(requestAnimationFrame); out.push([Number(getComputedStyle(document.querySelector('.tour-say > div')).opacity), getComputedStyle(document.querySelector('.stu [data-tour=rent]')).backgroundColor]) }
    return out
  })
  expect(seen.some(([words]) => words > 0 && words < 1)).toBe(true)
  expect(new Set(seen.map(([, light]) => light)).size).toBeGreaterThan(3)
  expect(seen.at(-1)[0]).toBe(1)
})

test('with reduced motion it fades in its place', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 700 })
  await someoneNew(page)
  await page.goto('/me')
  await expect(tour(page)).toBeVisible()
  await still(page)
  const frames = await watch(page, '.pane', 500)
  expect(frames.some((f) => f.opacity > 0 && f.opacity < 1)).toBe(true)
  expect(frames.every((f) => f.transform === 'none')).toBe(true)
  expect(frames.at(-1).visibility).toBe('hidden')
})

test('a light keeps its shape until it is out, and afterwards the tabs are as quick as before', async ({ page }) => {
  await someoneNew(page)
  await page.goto('/me')
  await press(page, 'Show me around')
  await press(page, 'Next: Proof')
  await still(page)
  const corners = await page.evaluate(async () => {
    const tab = document.querySelector('.stu [data-tour=proof]'), seen = []
    document.querySelector('.tour .btn').click()
    for (let i = 0; i < 40; i++) { await new Promise(requestAnimationFrame); const now = getComputedStyle(tab); seen.push([Number(now.backgroundColor.match(/, ([\d.]+)\)$/)?.[1] ?? 1), now.borderTopRightRadius]) }
    return seen
  })
  expect(corners.filter(([light, corner]) => light > 0.05 && light < 1 && corner !== '0px')).toEqual([])
  expect(corners.at(-1)[1]).not.toBe('0px')
  await press(page, 'Close the tour')
  const speeds = await page.locator('.stu a').evaluateAll((all) => [...new Set(all.map((el) => getComputedStyle(el).transition))])
  expect(speeds).toHaveLength(1)
})
