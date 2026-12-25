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
  await says(page, 'If it is late. Ask for it in writing, with your proof.')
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

test('the line of dates follows a drag, and settles on the nearest date', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(100) })
  await page.goto('/me')
  await says(page, 'They have it.')
  const { x, y, width } = await page.locator('.time-marks').boundingBox()
  const at = (moment) => x + (width * moment) / 6
  const mark = () => page.locator('.time-marks > b').evaluate((el) => parseFloat(el.style.left))
  await page.mouse.move(at(1), y + 24)
  await page.mouse.down()
  await page.mouse.move(at(2.4), y + 24, { steps: 4 })
  // Between two dates it stands where the finger is.
  expect(Math.abs((await mark()) - (2.4 / 6) * 100)).toBeLessThan(2)
  await page.mouse.move(at(3.8), y + 24, { steps: 4 })
  await says(page, 'Due back.')
  await page.mouse.up()
  await expect.poll(mark).toBeCloseTo((4 / 6) * 100, 1)
  await expect(line(page)).toHaveAttribute('aria-valuetext', /^30 days after that, Due back/)
})

test('each month of rent has its pane, and a missing month stays dark in its place', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: `${monthsAgo(3)}-01` })
  for (const n of [1, 3]) await request(page, 'PUT', `/stays/${stay}/rent/${monthsAgo(n)}`, { rent: 700000, method: 'upi', payee: 'test@upi' })
  await page.goto('/me')
  await says(page, 'They have it. 2 months of rent saved, 2 missing.')
  await expect(page.getByRole('img', { name: 'The rent of 2 of 4 months is saved' })).toHaveCount(1)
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
    await page.goto('/me')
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

  test('a tap skips the slow light', async ({ page }) => {
    await returned(page)
    await page.goto('/me')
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
  await page.getByRole('navigation', { name: 'Open a page' }).getByRole('link', { name: 'Proof' }).click()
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
