import { expect, test } from '@playwright/test'
import { addStay, daysAgo, fitsEverywhere, leave, monthsAgo, newStudent, request, says } from './helpers.js'

const line = (page) => page.getByRole('slider', { name: 'Move through your stay' })
const large = (page, words) => expect(page.locator('.dep-big')).toHaveText(words)
const skyOf = (page) => page.locator('.am').evaluate((el) => getComputedStyle(el).getPropertyValue('--sky').trim())
const EMBER = /^linear-gradient\(#130D1D/i
const back = (page, stay, amount, on = daysAgo(0)) => request(page, 'POST', `/stays/${stay}/refunds`, { amount, on })

test('the line of dates works with a keyboard, and leads back to today', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me')
  await expect(line(page)).toHaveAttribute('aria-valuetext', 'Today, You paid it today. Next, take photos of your room, before you unpack.')
  await line(page).focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
  await says(page, 'If it has not come. Ask for it in writing, with your proof.')
  // Late is always Ember, and the amount stays what they hold.
  await expect.poll(() => skyOf(page)).toMatch(EMBER)
  await large(page, '₹14,000')
  await page.keyboard.press('End')
  await says(page, 'It comes back.')
  await expect(page.getByRole('button', { name: 'The date after' })).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Home')
  await says(page, 'You paid it today.')
  await page.getByRole('button', { name: 'The date after' }).click()
  await says(page, 'Save your rent.')
  await page.getByRole('button', { name: 'Back to today' }).click()
  await says(page, 'You paid it today.')
  await expect(page.getByRole('link', { name: 'Add room photos', exact: true })).toBeVisible()
})

test('one step away from it, today keeps its name on the line, and the keyboard never loses its place', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(100) })
  await page.goto('/me')
  await says(page, 'They have it.')
  const names = page.locator('.time-marks > span')
  await page.getByRole('button', { name: 'The date after' }).click()
  await expect(names.filter({ hasText: 'Today' })).toHaveCount(1)
  await expect(names.filter({ hasText: '30 days before you leave' })).toHaveCount(1)
  const apart = await names.evaluateAll((all) => { const b = all.map((el) => el.getBoundingClientRect()).sort((p, q) => p.left - q.left); return Math.min(...b.slice(1).map((r, i) => r.left - b[i].right)) })
  expect(apart).toBeGreaterThanOrEqual(8)
  await page.getByRole('button', { name: 'Back to today' }).press('Enter')
  await expect(page.getByRole('button', { name: /^Save .+’s rent$/ })).toBeFocused()
  // Saving the rent takes this button away. The one that comes instead has the focus.
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('dialog', { name: /rent/ })
  await sheet.getByLabel(/rent/).first().fill('7000')
  await sheet.getByLabel('How you paid').selectOption('cash')
  await sheet.getByRole('button', { name: /^Save .+ rent$/ }).click()
  await expect(sheet).toBeHidden()
  await expect(page.locator('.dep-water .btn')).toBeFocused()
})

test('the keyboard goes on at the new button, also when that one comes after the sheet has closed', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(100) })
  await page.clock.install()
  await page.goto('/me')
  const save = page.locator('.dep-water button.btn')
  await save.press('Enter')
  await expect(page.getByRole('dialog', { name: /rent/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(save).toBeFocused()
  // This month is saved somewhere else, and the page hears of it when it looks again.
  await request(page, 'PUT', `/stays/${stay}/rent/${daysAgo(0).slice(0, 7)}`, { rent: 700000, method: 'cash' })
  await page.clock.fastForward(60_000)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })))
  await expect(page.locator('.dep-water a.btn')).toBeFocused()
})

test('the mark is there at once with the arrow keys, and glides after a press', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(100) })
  await page.goto('/me')
  await says(page, 'They have it.')
  await page.locator('.time-marks > b').evaluate((el) => { window.glides = 0; el.addEventListener('transitionrun', (e) => { if (e.propertyName === 'transform') window.glides++ }) })
  const glides = () => page.evaluate(() => window.glides)
  await page.getByRole('button', { name: 'The date before' }).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(line(page)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await says(page, 'You paid it.')
  await page.waitForTimeout(100)
  expect(await glides()).toBe(0)
  await page.getByRole('button', { name: 'The date after' }).click()
  await expect.poll(glides).toBe(1)
})

test('the edge of an arrow is the arrow, and not the end of the line', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(100) })
  await page.goto('/me')
  await says(page, 'They have it.')
  await page.getByRole('button', { name: 'The date before' }).click({ position: { x: 3, y: 24 } })
  await says(page, 'You paid it.')
})

test('another deposit that is late stands first on the white page, and opening it starts at its name', async ({ page }) => {
  await newStudent(page)
  const old = await addStay(page, { pg: 'Test PG 1', movedIn: daysAgo(300) })
  await leave(page, old, 33)
  await addStay(page, { pg: 'Test PG 2', movedIn: daysAgo(30) })
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/me')
  await expect(page.locator('.dep-page h2').first()).toHaveText('Your other deposits')
  await expect(page.locator('.dep-page h2').first()).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: /Test PG 1/ }).press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 1' })).toBeFocused()
  // The other one is calm now, so what to do comes first.
  await expect(page.locator('.dep-page h2').first()).toHaveText('What to do next')
})

test('the line of dates follows a drag, and settles on the nearest date', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(100) })
  await page.goto('/me')
  await says(page, 'They have it.')
  const { x, y, width } = await page.locator('.time-marks').boundingBox()
  const at = (moment) => x + (width * moment) / 6
  // Where the middle of the mark is, in parts of a hundred of the line.
  const mark = () => page.locator('.time-marks > b').evaluate((el) => { const [a, b] = [el, el.parentElement].map((e) => e.getBoundingClientRect()); return ((a.left + a.width / 2 - b.left) / b.width) * 100 })
  await page.mouse.move(at(1), y + 24)
  await page.mouse.down()
  await page.mouse.move(at(2.4), y + 24, { steps: 4 })
  // Between two dates it stands exactly under the finger.
  expect(Math.abs((await mark()) - (2.4 / 6) * 100)).toBeLessThan(0.5)
  await page.mouse.move(at(3.8), y + 24, { steps: 4 })
  await says(page, 'Due back.')
  await page.mouse.up()
  await expect.poll(mark).toBeCloseTo((4 / 6) * 100, 0)
  // Firefox sends the last place once more after the finger has let go. The mark stays at its date.
  await line(page).evaluate((el) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '3.8'); el.dispatchEvent(new Event('input', { bubbles: true })) })
  await page.waitForTimeout(400)
  expect(await mark()).toBeCloseTo((4 / 6) * 100, 0)
  await expect(line(page)).toHaveAttribute('aria-valuetext', /^30 days after you leave, Due back/)
})

test('each month of rent has its pane, and a missing month stays dark in its place', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: `${monthsAgo(3)}-01` })
  for (const n of [1, 3]) await request(page, 'PUT', `/stays/${stay}/rent/${monthsAgo(n)}`, { rent: 700000, method: 'upi', payee: 'test@upi' })
  await page.goto('/me')
  await says(page, 'They have it. 2 months of rent saved, 2 missing.')
  await expect(page.getByRole('img', { name: '2 of 4 months of rent saved' })).toHaveCount(1)
})

test('a part came back: the large words say what is missing, and the light says how much came', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(300) })
  await leave(page, stay, 10)
  await back(page, stay, 400000)
  await page.goto('/me')
  await large(page, '₹10,000')
  await says(page, 'They have 20 days left to return it. ₹4,000 came back already.')
  await expect(page.getByRole('img', { name: '₹4,000 of ₹14,000 came back' })).toHaveCount(1)
})

test.describe('all of it came back', () => {
  const returned = async (page) => {
    await newStudent(page)
    const stay = await addStay(page, { movedIn: daysAgo(300) })
    await leave(page, stay, 20)
    await back(page, stay, 1400000)
  }
  const slowly = (page) => page.locator('.dep-back')

  test('the light fills slowly once, and never again', async ({ page }) => {
    await returned(page)
    await page.goto('/me', { waitUntil: 'commit' }) // it may be over before every picture has loaded
    await expect(slowly(page)).toHaveCount(1)
    await large(page, '₹14,000')
    await says(page, 'It came back. All of it.')
    await expect(page.getByRole('link', { name: 'Tell the next student' })).toHaveAttribute('href', '/me/share')
    await expect.poll(() => skyOf(page)).not.toMatch(EMBER)
    await page.reload()
    await says(page, 'It came back. All of it.')
    await page.waitForTimeout(500) // longer than it stays dark
    await expect(slowly(page)).toHaveCount(0)
  })

  test('it ends by itself, and a tap at the very start skips it for good', async ({ page }) => {
    await returned(page)
    await page.goto('/me', { waitUntil: 'commit' }) // it may be over before every picture has loaded
    await expect(slowly(page)).toHaveCount(1)
    await expect(slowly(page)).toHaveCount(0)
    await page.evaluate(() => localStorage.removeItem('amanat.back'))
    // Pressed as soon as the page is there, while it is still dark.
    await page.addInitScript(() => {
      window.seen = []
      new MutationObserver(() => {
        const dep = document.querySelector('.dep:has(h2.dep-big)')
        if (dep && !window.pressed) { window.pressed = true; setTimeout(() => dep.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 50) }
        if (document.querySelector('.dep-back')) window.seen.push('slow')
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
    })
    await page.reload()
    await says(page, 'It came back. All of it.')
    await page.waitForTimeout(600) // longer than it stays dark
    expect(await page.evaluate(() => [window.pressed, window.seen])).toEqual([true, []])
  })

  test('a tap skips the slow light', async ({ page }) => {
    await returned(page)
    await page.goto('/me', { waitUntil: 'commit' }) // it may be over before every picture has loaded
    await expect(slowly(page)).toHaveCount(1)
    await page.locator('.dep').click({ position: { x: 20, y: 300 } })
    await expect(slowly(page)).toHaveCount(0)
    await says(page, 'It came back. All of it.')
  })

  test('with reduced motion it is simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await returned(page)
    await page.goto('/me')
    await says(page, 'It came back. All of it.')
    expect(await skyOf(page)).not.toMatch(EMBER)
    await page.waitForTimeout(500)
    await expect(slowly(page)).toHaveCount(0)
  })
})

test('on a phone the dates are a list, and every page of the record has a row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(100) })
  await page.goto('/me')
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 1' })).toBeVisible()
  await expect(line(page)).toHaveCount(0)
  // The one thing to do is there without scrolling.
  await expect(page.getByRole('button', { name: /^Save .+’s rent$/ })).toBeInViewport({ ratio: 1 })
  await page.getByRole('navigation', { name: 'The rest of your record' }).getByRole('link', { name: 'Proof' }).click()
  await expect(page).toHaveURL('/me/proof')
  await page.goBack()
  await page.getByRole('link', { name: 'Settings' }).first().click()
  await expect(page).toHaveURL('/me/settings')
})

test('it fits at every width when a part came back late, with a large amount', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(400), deposit: 12500000 })
  await leave(page, stay, 130)
  await back(page, stay, 2500000)
  await fitsEverywhere(page, '/me')
})

test('it fits at every width when all of it came back', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(300), deposit: 12500000 })
  await leave(page, stay, 33)
  await back(page, stay, 12500000)
  await fitsEverywhere(page, '/me')
})
