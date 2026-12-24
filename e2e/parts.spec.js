import { expect, test } from '@playwright/test'
import { addStay, daysAgo, leave, newStudent, signIn } from './helpers.js'

test('the links of a student never lie on the header', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(141) })
  for (const path of ['/me', '/me/rent']) {
    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0)
      const [header, links, title] = await Promise.all(['.head', '.stu', 'h1'].map((part) => page.locator(part).first().boundingBox()))
      // On My deposit a phone has no room for them on the sky. They stand further down, as a list.
      expect([path, width, !links]).toEqual([path, width, path === '/me' && width === 390])
      if (links) expect([links.y >= header.y + header.height, title.y >= links.y + links.height]).toEqual([true, true])
    }
  }
})

test('the header and the bar of the browser follow the sky, and are white elsewhere', async ({ page }) => {
  const bar = () => page.locator('meta[name=theme-color]').getAttribute('content')
  await newStudent(page)
  await leave(page, await addStay(page, { movedIn: daysAgo(300) }), 33)
  await page.goto('/me')
  await expect.poll(bar).toMatch(/^#130D1D$/i)
  await expect(page.locator('.head')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect.poll(bar).toBe('#FFFFFF')
  await expect(page.locator('.head')).toHaveCSS('color', 'rgb(18, 22, 29)')
})

test('Search finds a PG by name from any page, and keeps what was typed', async ({ page }) => {
  await page.goto('/help')
  const button = page.getByRole('button', { name: 'Search' })
  await button.click()
  const sheet = page.getByRole('dialog', { name: 'Find a PG by name' })
  await expect(sheet.getByRole('searchbox')).toBeFocused()
  await page.keyboard.type('pg 2')
  await expect(sheet.getByRole('link', { name: /^Test PG 2/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sheet.getByRole('searchbox')).toHaveValue('pg 2')
  await sheet.getByRole('link', { name: /^Test PG 2/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 2' })).toBeVisible()
  await expect(sheet).toHaveCount(0)
})

test('a button that is not ready says why, and a press sends nothing', async ({ page }) => {
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/messages')
  await page.getByRole('button', { name: /^First request in English/ }).click()
  const save = page.getByRole('dialog').getByRole('button', { name: 'Save' })
  await expect(save).toHaveAccessibleDescription('First change the words.')
  const sent = []
  page.on('request', (r) => r.method() !== 'GET' && sent.push(r.url()))
  // It can still be reached and pressed, so that everyone can find out why.
  await save.press('Enter')
  await save.click({ force: true })
  await expect(save).toHaveAttribute('aria-disabled', 'true')
  expect(sent).toEqual([])
})

test('the message with Undo stays 6 seconds, and longer while someone points at it', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(40) })
  await page.clock.install()
  await page.goto('/me/rent')
  await page.getByRole('button', { name: /^Save / }).first().click()
  await page.getByRole('button', { name: 'Save without it' }).click()
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeVisible()
  await undo.hover()
  await page.clock.runFor(20_000)
  await expect(undo).toBeVisible()
  await page.mouse.move(5, 5)
  await page.clock.runFor(5_500)
  await expect(undo).toBeVisible()
  await page.clock.runFor(1_000)
  await expect(undo).toHaveCount(0)
})

test.describe('a sheet under a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('goes back after a small pull, leaves after a flick or a tap outside, and keeps what was typed', async ({ page }) => {
    await newStudent(page)
    await addStay(page, { movedIn: daysAgo(70), photos: true })
    await page.goto('/me')
    const open = () => page.getByRole('button', { name: /^Save / }).first().tap()
    const sheet = page.getByRole('dialog')
    const place = async () => Math.round((await sheet.boundingBox()).y)
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 150, y }] })

    await open()
    await sheet.getByRole('textbox').fill('7350')
    await sheet.getByRole('heading').first().tap()
    await expect.poll(async () => { const now = await place(); await page.waitForTimeout(60); return now === await place() }).toBe(true)
    const top = await place()
    await touch('touchStart', top + 30)
    for (let y = 0; y <= 90; y += 15) await touch('touchMove', top + 30 + y)
    await expect.poll(place).toBeGreaterThan(top + 50)
    await page.waitForTimeout(120) // a finger that stops first has no speed
    await touch('touchEnd')
    await expect.poll(place).toBe(top)

    await touch('touchStart', top + 30)
    for (let y = 0; y <= 100; y += 20) await touch('touchMove', top + 30 + y)
    await touch('touchEnd')
    await expect(sheet).toHaveCount(0)

    await open()
    await expect(sheet.getByRole('textbox')).toHaveValue('7,350')
    await page.touchscreen.tap(150, 20)
    await expect(sheet).toHaveCount(0)
  })
})

test('a page that cannot load without internet says so, and blames nobody', async ({ page, context }) => {
  await page.goto('/pgs')
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await page.getByRole('link', { name: 'How it works' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'You are offline' })).toBeVisible()
  await expect(page.getByText('Connect to the internet, then try again.')).toBeVisible()
})
