import { expect, test } from '@playwright/test'
import { accessible, newStudent } from './helpers.js'

// Someone who has never been here.
test.use({ storageState: { cookies: [], origins: [] } })

const tour = (page) => page.getByRole('complementary', { name: 'A short tour' })
// While something still slides in, Playwright scrolls the page and tries again. A person does not.
const still = (page) => tour(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))).then(() => {}))
const press = async (page, name) => { await still(page); await tour(page).getByRole('button', { name, exact: true }).click() }
const lit = (page) => page.locator('[data-tour]:visible').evaluateAll((all) => all.filter((el) => getComputedStyle(el).boxShadow.match(/0px 0px 0px [24]px/)).map((el) => el.dataset.tour))
const boxOf = (place) => place.evaluate((el) => { const { left, top, right, bottom } = el.getBoundingClientRect(); return { left: Math.round(left), top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom) } })
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top

const WALKS = {
  computer: [{ width: 1440, height: 900 }, ['pg', 'filter', 'search', 'compare', 'deposit']],
  laptop: [{ width: 1366, height: 768 }, ['pg', 'filter', 'search', 'compare', 'deposit']],
  tablet: [{ width: 820, height: 1100 }, ['pg', 'filter', 'search', 'compare', 'deposit']],
  phone: [{ width: 390, height: 700 }, ['pg', 'filter', 'search', 'deposit']],
  'small phone': [{ width: 360, height: 640 }, ['pg', 'filter', 'search', 'deposit']],
}
for (const [name, [viewport, steps]] of Object.entries(WALKS)) {
  test(`asks first, then lights up one thing after the other and never covers it, on a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/pgs')
    await expect(tour(page).getByRole('heading')).toHaveText('Are you new here?')
    expect(await lit(page)).toEqual([])
    await press(page, 'Show me around')
    const next = tour(page).locator('.btn')
    let stood
    for (const [i, step] of steps.entries()) {
      await expect(tour(page)).toContainText(`${i + 1} of ${steps.length}`)
      await expect.poll(async () => new Set(await lit(page))).toEqual(new Set([step]))
      const thing = page.locator(`[data-tour=${step}]:visible`)
      // The page may still be moving there.
      await expect.poll(async () => { const box = await boxOf(tour(page)); return (await Promise.all((await thing.all()).map(boxOf))).every((one) => apart(one, box) && one.bottom > 0 && one.top < viewport.height) }).toBe(true)
      // The button for the next step waits under the same finger.
      await still(page)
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

test('is there on the first visit only', async ({ page }) => {
  await page.goto('/pgs')
  await expect(tour(page)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'All 5 PGs' })).toBeVisible()
  await expect(tour(page)).toBeHidden()
})

test('"Not now" ends it, also when someone comes back from another page', async ({ page }) => {
  await page.goto('/pgs')
  await press(page, 'Not now')
  await expect(tour(page)).toBeHidden()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Compare' }).click()
  await expect(page).toHaveURL('/compare')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'All 5 PGs' })).toBeVisible()
  await expect(tour(page)).toBeHidden()
})

test('the page can be used meanwhile, and the tour waits at its step', async ({ page }) => {
  await page.goto('/pgs')
  await press(page, 'Show me around')
  await press(page, 'Next: the choices')
  await page.getByRole('button', { name: 'both areas' }).click()
  const sheet = page.getByRole('dialog', { name: 'Which area?' })
  await sheet.getByRole('radio', { name: 'Law Gate' }).check()
  await sheet.getByRole('button', { name: 'Show 3 PGs' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('3 PGs')
  await expect(tour(page)).toContainText('2 of 5')
  await page.getByRole('link', { name: /^See this PG/ }).click()
  await expect(page).toHaveURL(/\/pgs\/\w{24}/)
  await expect(tour(page)).toBeHidden()
  await page.goBack()
  await expect(tour(page)).toContainText('2 of 5')
  await press(page, 'Back')
  await expect(tour(page)).toContainText('1 of 5')
})

test('works with the keyboard only, and Escape closes it', async ({ page }) => {
  await page.goto('/pgs')
  await tour(page).getByRole('button', { name: 'Show me around' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(tour(page)).toContainText('2 of 5')
  await expect(tour(page).getByRole('button', { name: 'Next: Search' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(tour(page)).toBeHidden()
  await expect(page.locator('#main')).toBeFocused()
})

test('never shows for someone who is signed in, or on another page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(tour(page)).toHaveCount(0)
  await newStudent(page)
  await page.goto('/pgs')
  await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'All 5 PGs' })).toBeVisible()
  await expect(tour(page)).toHaveCount(0)
})

for (const width of [320, 390, 1440]) {
  test(`fits and is accessible at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('/pgs')
    await press(page, 'Show me around')
    await expect(tour(page)).toContainText('1 of')
    expect(await tour(page).evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0])
    const small = await tour(page).getByRole('button').evaluateAll((all) => all.filter((el) => el.offsetHeight < 44 || el.offsetWidth < 44).map((el) => el.textContent))
    expect(small).toEqual([])
    await accessible(page, { resize: false })
  })
}

test('can be read and closed in a very low window', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 })
  await page.goto('/pgs')
  await press(page, 'Show me around')
  await tour(page).getByRole('button', { name: 'Close the tour' }).click()
  await expect(tour(page)).toBeHidden()
})
