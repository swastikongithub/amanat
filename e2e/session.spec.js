import { expect, test } from '@playwright/test'
import { addStay, newStudent, request, signIn } from './helpers.js'

const broken = { status: 500, json: { error: { code: 'server' } } }
const signOut = (page) => page.getByRole('button', { name: 'Sign out' }).click()
const menu = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })

test('signing out leads away without a fault, also when the next page takes its time', async ({ page }) => {
  const faults = []
  page.on('pageerror', (e) => faults.push(e.message))
  page.on('console', (m) => m.type() === 'error' && faults.push(m.text()))
  await newStudent(page)
  await page.goto('/me/settings')
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  // Meanwhile the old page still stands on the screen, and must not fall apart.
  await page.route((url) => url.pathname === '/pgs', async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.continue() })
  await signOut(page)
  await expect(page).toHaveURL('/pgs')
  await expect(menu(page, 'Sign in')).toBeVisible()
  expect(faults).toEqual([])
})

test('signing out takes along what was typed in this tab', async ({ page }) => {
  await newStudent(page)
  await page.goto('/owners')
  await page.getByLabel('Your name').fill('Test Tenant')
  await page.goto('/me/settings')
  await signOut(page)
  await expect(page).toHaveURL('/pgs')
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain('Test Tenant')
  await page.goto('/owners')
  await expect(page.getByLabel('Your name')).toHaveValue('')
})

test('after a sign-in that ended by itself, only the same person finds what they typed', async ({ page, context }) => {
  const first = await newStudent(page)
  const name = page.getByLabel('Your name')
  const type = async (words) => { await name.fill(words); await page.waitForLoadState('networkidle') }
  await page.goto('/owners')
  await expect(menu(page, 'Settings')).toBeVisible()
  await type('Test Tenant')
  // Nobody is signed in: it is not shown, and what a visitor types is their own.
  await context.clearCookies()
  await page.goto('/owners')
  await expect(menu(page, 'Sign in')).toBeVisible()
  await expect(name).toHaveValue('')
  await type('Test Visitor')
  // The visitor signs in and keeps what they typed just before.
  await signIn(page, 'owner60001')
  await page.goto('/owners')
  await expect(menu(page, 'Settings')).toBeVisible()
  await expect(name).toHaveValue('Test Visitor')
  await page.waitForLoadState('networkidle')
  await context.clearCookies()
  await page.goto('/owners')
  await expect(menu(page, 'Sign in')).toBeVisible()
  await expect(name).toHaveValue('')
  await page.waitForLoadState('networkidle')
  await signIn(page, first)
  await page.goto('/owners')
  await expect(menu(page, 'Settings')).toBeVisible()
  await expect(name).toHaveValue('Test Tenant')
  // No email stays in the browser.
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }))).not.toContain('example.test')
})

for (const [who, path] of [['student', '/me/start'], ['admin', '/staff/pgs']]) {
  test(`a refresh of the account that fails takes nothing off a page of a ${who}`, async ({ page }) => {
    await page.clock.install()
    if (who === 'admin') await signIn(page, who, { staff: true })
    else await newStudent(page)
    await page.goto(path)
    const control = who === 'admin' ? page.getByRole('combobox', { name: /Test PG 1/ }).first() : page.getByLabel('Room number, if you like')
    if (who === 'student') await control.fill('12')
    const there = await control.inputValue()
    await page.waitForLoadState('networkidle')
    let asked = 0
    await page.route('**/api/me', (r) => { asked++; return r.fulfill(broken) })
    // Someone comes back to this tab after a while, and the site asks again who they are. It tries twice.
    await page.clock.fastForward(6 * 60_000)
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
    await expect.poll(() => asked).toBe(1)
    await expect.poll(async () => { await page.clock.runFor(1000); return asked }).toBe(2)
    await page.clock.runFor(1000)
    await expect(control).toHaveValue(there)
    await expect(page.getByText('This page did not load')).toHaveCount(0)
  })
}

test('Back after signing out does not bring a private page out of the memory of the browser', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me')
  await expect(page.getByText('₹14,000').first()).toBeVisible()
  await page.waitForLoadState('networkidle')
  // The test browser has no such memory. This is what a browser tells a page that it brings back.
  await request(page, 'POST', '/auth/signout')
  await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })) })
  await expect(page).toHaveURL('/signin?next=%2Fme')
  await expect(page.getByText('₹14,000')).toHaveCount(0)
})

test('a sign-out that fails says so, for students and for staff, also without internet', async ({ page, context }) => {
  const says = 'That did not work, so you are still signed in. Try again.'
  await newStudent(page)
  await page.goto('/me/settings')
  await page.route('**/api/auth/**', (r) => r.fulfill(broken))
  await signOut(page)
  await expect(page.getByRole('alert')).toHaveText(says)
  await page.unroute('**/api/auth/**')
  await context.setOffline(true)
  await signOut(page)
  await expect(page.getByRole('alert')).toHaveText(says)
  await context.setOffline(false)
  await signOut(page)
  await expect(page).toHaveURL('/pgs')

  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff')
  await page.route('**/api/auth/**', (r) => r.fulfill(broken))
  await page.getByRole('button', { name: 'Leave' }).click()
  await expect(page.getByText(says)).toBeVisible()
})
