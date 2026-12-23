import { expect, test } from '@playwright/test'
import { signIn } from './helpers.js'

const list = '**/api/pgs?*'

test('a visitor searches, and the address keeps the search', async ({ page }) => {
  await page.goto('/pgs')
  await expect(page.getByRole('heading', { name: '5 PGs near LPU' })).toBeVisible()
  await page.getByLabel('PG for').selectOption('girls')
  // A co-living PG takes girls too, and says what it is.
  await expect(page.getByText('Co-living, Law Gate, 5 min walk')).toBeVisible()
  await page.getByLabel('Area').selectOption('Green Valley')
  await expect(page.getByRole('heading', { name: '2 PGs near LPU' })).toBeVisible()
  await page.getByLabel('Monthly cost', { exact: true }).selectOption('8000')
  await expect(page.getByRole('link', { name: 'Test PG 4' })).toBeVisible()
  await expect(page.getByText('Details not checked yet')).toBeVisible()
  await expect(page).toHaveURL(/who=girls.*area=Green/)
  await page.reload()
  await expect(page.getByRole('heading', { name: '1 PG near LPU' })).toBeVisible()
})

test('no result offers a way back', async ({ page }) => {
  await page.goto('/pgs?q=zzz')
  await page.getByRole('button', { name: 'Clear the filters' }).click()
  await expect(page.getByRole('heading', { name: '5 PGs near LPU' })).toBeVisible()
  await expect(page.getByLabel('PG name')).toHaveValue('')
})

test('an empty list invites the first PG', async ({ page }) => {
  await page.route(list, (r) => r.fulfill({ json: { total: 0, pgs: [] } }))
  await page.goto('/pgs')
  await expect(page.getByText('There are no PGs on the list yet')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clear the filters' })).toHaveCount(0)
})

test('while the list loads, the layout is already there', async ({ page }) => {
  let answer
  await page.route(list, (r) => { answer = () => r.continue() })
  await page.goto('/pgs')
  await expect(page.getByRole('status', { name: 'Loading PGs' })).toBeVisible()
  answer()
  await expect(page.getByRole('heading', { name: '5 PGs near LPU' })).toBeVisible()
})

test('when the server fails, it says whose fault it is and keeps the filters', async ({ page }) => {
  let broken = true
  await page.route(list, (r) => (broken ? r.fulfill({ status: 500, json: { error: { code: 'server' } } }) : r.continue()))
  await page.goto('/pgs?area=Law+Gate')
  await expect(page.getByRole('heading', { name: 'The list did not load' })).toBeVisible()
  await expect(page.getByText('The problem is on our side. Your filters are still set.')).toBeVisible()
  await expect(page.getByLabel('Area')).toHaveValue('Law Gate')
  broken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: '3 PGs near LPU' })).toBeVisible()
})

test('offline, it shows the saved list and its date, then recovers', async ({ page, context }) => {
  await page.goto('/pgs')
  await expect(page.getByRole('heading', { name: '5 PGs near LPU' })).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByText(/You are offline\. This is the list we saved on \d+ \w+\./)).toBeVisible()
  await page.getByLabel('Area').selectOption('Law Gate')
  await expect(page.getByRole('link', { name: 'Test PG 2' })).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByRole('heading', { name: '3 PGs near LPU' })).toBeVisible()
  await expect(page.getByText('You are offline')).toHaveCount(0)
})

test('one PG shows what we know, and says what we do not know', async ({ page }) => {
  await page.goto('/pgs?q=pg+5')
  await page.getByRole('link', { name: 'Test PG 5' }).click()
  await expect(page.getByText('This PG may be closed.')).toBeVisible()
  await expect(page.getByText('We do not know yet. Nobody has shared a deposit record')).toBeVisible()
  await expect(page.getByText('We do not know the rent yet.')).toBeVisible()
  await expect(page.getByText('Not known yet').first()).toBeVisible()
  await page.goto('/pgs/0123456789abcdef01234567')
  await expect(page.getByRole('heading', { name: 'We can’t find that page' })).toBeVisible()
})

test('one PG explains a failed load', async ({ page }) => {
  await page.route('**/api/pgs/*', (r) => r.fulfill({ status: 500, json: {} }))
  await page.goto('/pgs/0123456789abcdef01234567')
  await expect(page.getByRole('heading', { name: 'This PG did not load' })).toBeVisible()
})

test('up to three PGs can be compared, and the best value is marked', async ({ page }) => {
  await page.goto('/pgs')
  for (const n of [1, 2, 3, 4]) await page.getByRole('checkbox', { name: `Compare Test PG ${n}` }).check()
  // The fourth one lets go of the first.
  await expect(page.getByRole('checkbox', { name: 'Compare Test PG 1' })).not.toBeChecked()
  await page.getByRole('checkbox', { name: 'Compare Test PG 4' }).uncheck()
  await page.getByRole('checkbox', { name: 'Compare Test PG 1' }).check()
  await page.locator('.tray').getByRole('link', { name: 'Compare' }).click()
  await expect(page.getByRole('row', { name: /Deposit to pay/ })).toContainText('₹8,500Lowest')
  await expect(page.getByRole('row', { name: /Walk from LPU/ })).toContainText('5 minShortest')
  await expect(page.getByText('Co-living, Law Gate')).toBeVisible()
  await page.getByRole('button', { name: 'Remove Test PG 2' }).click()
  await page.getByLabel('Add a PG').selectOption({ label: 'Test PG 5' })
  await expect(page.getByRole('link', { name: 'Test PG 5' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Test PG 5' })).toBeVisible()
})

test('suggesting a PG keeps the typed words through sign-in', async ({ page }) => {
  await page.goto('/pgs/new')
  await page.getByRole('button', { name: 'Send this PG' }).click()
  await expect(page.getByRole('alert')).toBeFocused()
  await page.getByRole('link', { name: 'Type the PG’s name so we can look for it.' }).click()
  await expect(page.getByLabel('PG name')).toBeFocused()
  await page.getByLabel('PG name').fill('Test PG Lost')
  await page.getByLabel('Nearest shop or landmark').fill('Test Shop')
  await page.getByRole('button', { name: 'Send this PG' }).click()
  await expect(page).toHaveURL('/signin?next=/pgs/new')
  await page.getByRole('button', { name: 'student1' }).click()
  await expect(page.getByText('Tick both boxes to continue.')).toBeVisible()
  await page.getByLabel('I am 18 or older').check()
  await page.getByLabel('I agree to the terms').check()
  await page.getByRole('button', { name: 'student1' }).click()
  await expect(page).toHaveURL('/pgs/new')
  await expect(page.getByLabel('PG name')).toHaveValue('Test PG Lost')
  await page.getByRole('button', { name: 'Send this PG' }).click()
  await expect(page.getByText('Thank you. We will check Test PG Lost')).toBeVisible()
})

test('someone under 18 gets no account and a way on', async ({ page }) => {
  await page.goto('/signin')
  await page.getByRole('button', { name: 'I am under 18' }).click()
  await expect(page.getByText('You can’t have an account yet')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0)
  await page.locator('main').getByRole('link', { name: 'Find a PG' }).click()
  await expect(page).toHaveURL('/pgs')
})

test('signing out ends the session', async ({ page }) => {
  await signIn(page, 'student2')
  await page.goto('/pgs')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
})
