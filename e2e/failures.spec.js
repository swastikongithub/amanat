import { expect, test } from '@playwright/test'
import { addStay, newOwner, newStudent, openCheck, refreshFails, request, sendCase, signIn, toldCase } from './helpers.js'

const broken = { status: 500, json: { error: { code: 'server' } } }

test('every page that needs data says when the server fails, and tries again', async ({ page }) => {
  test.slow()
  await newOwner(page)
  await toldCase(page)
  // One page for each address that a page reads first. [page, address to break, words of the page once it works]
  const pages = [
    ['/pgs', '**/api/pgs?*', 'All 5 PGs'], ['/owner', '**/api/owner', 'Waiting for you'], ['/owners', '**/api/pgs?*', 'Claim'],
  ]
  for (const [path, address, works] of pages) {
    await page.route(address, (r) => r.fulfill(broken))
    await page.goto(path)
    await expect(page.getByRole('alert').first()).toBeVisible()
    await page.unroute(address)
    const again = page.getByRole('button', { name: 'Try now' })
    if (await again.count()) await again.first().click()
    await expect(page.getByText(works, { exact: false }).first()).toBeVisible()
  }
})

test('student and staff pages say when the server fails, and try again', async ({ page }) => {
  test.slow()
  await newStudent(page)
  await sendCase(page)
  const check = await openCheck(page, 'case')
  const pages = [
    ['/me', '**/api/stays', 'Your dates'], ['/me/share', '**/api/stays', 'You sent your case'], ['/me/refund', '**/api/stays', 'Getting your ₹'],
    ['/staff', '**/api/staff/check', 'All, '], [check, '**/api/staff/check/cases/*', 'What the rules found'], ['/staff/log', '**/api/staff/log*', 'Activity log'],
  ]
  for (const [path, address, works] of pages) {
    await page.route(address, (r) => r.fulfill(broken))
    await page.goto(path)
    await expect(page.getByText('This is our fault, not yours.')).toBeVisible()
    await page.unroute(address)
    await page.getByRole('button', { name: 'Try now' }).click()
    await expect(page.getByText('This is our fault, not yours.')).toHaveCount(0)
    await expect(page.getByText(works, { exact: false }).first()).toBeVisible()
  }
})

test('when the sign-in ended meanwhile, staff and students are sent to sign in, not told about a fault', async ({ page, context }) => {
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/pgs')
  await expect(page.getByRole('heading', { level: 1, name: 'PG list' })).toBeVisible()
  // Every answer renews the cookie, so wait for the last one.
  await page.waitForLoadState('networkidle')
  await context.clearCookies()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'To check' }).click()
  await expect(page.getByRole('link', { name: 'Go to staff sign in' })).toBeVisible()

  await newStudent(page)
  await addStay(page)
  // Only the staff time is over: the same browser is still signed in as a student.
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/pgs')
  await page.waitForLoadState('networkidle')
  await request(page, 'POST', '/auth/staff/signout')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'To check' }).click()
  await expect(page.getByRole('link', { name: 'Go to staff sign in' })).toBeVisible()

  await page.goto('/me/rent')
  await page.waitForLoadState('networkidle')
  await context.clearCookies()
  await page.getByRole('button', { name: /^Save / }).first().click()
  await page.getByRole('button', { name: 'Save without it' }).click()
  await expect(page).toHaveURL(/\/signin\?next=%2Fme%2Frent/)
})

test('a staff list that is there already stays alone when a later refresh fails', async ({ page }) => {
  await signIn(page, 'admin', { staff: true })
  await page.clock.install()
  for (const [path, address, there] of [['/staff', '**/api/staff/check', /to check/i], ['/staff/pgs', '**/api/staff/pgs', 'PG list'], ['/staff/messages', '**/api/staff/templates', 'Messages']]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: there })).toBeVisible()
    await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0)
    await refreshFails(page, address)
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
})
