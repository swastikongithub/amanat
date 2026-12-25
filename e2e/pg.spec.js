import { expect, test } from '@playwright/test'
import { pgNamed } from './helpers.js'

// The page of one PG as the site launches: with ratings switched off.
const phone = { width: 390, height: 844 }
const open = async (page, name = 'Test PG 1') => { await page.goto(`/pgs/${await pgNamed(page, name)}`); await expect(page.getByRole('heading', { level: 1, name })).toBeVisible() }
const answer = (page) => page.locator('#deposit').getByRole('heading', { level: 2 })

test('without ratings it shows what is known, a way to add the first record, and no trace of ratings or reviews', async ({ page }) => {
  await open(page)
  await expect(answer(page)).toHaveText('No records yet')
  for (const fact of ['₹7,000 a month, advertised', '₹14,000 deposit', '7 minutes on foot to LPU', '10 pm gate closes']) await expect(page.locator('.known').filter({ hasText: fact })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lived here? Yours can be the first light' })).toHaveAttribute('href', /\/me\/start\?pg=/)
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(/rating|reviews?\b|questions\b/i)
  for (const names of ['.pg-names', '.pg-bar nav']) await expect(page.locator(names).getByRole('link', { includeHidden: true })).toHaveText(['Deposit', 'Real cost', 'Rules'])
})

test('it keeps every fact of the PG, and says what nobody knows', async ({ page }) => {
  await open(page)
  const rules = page.locator('#rules')
  for (const row of ['Gate closes10 pm', 'MealsBreakfast and dinner', 'Run byTest Operator A', 'PhotosNone yet']) await expect(rules.locator('dl > div').filter({ hasText: row })).toBeVisible()
  const cost = page.locator('#cost')
  await expect(cost).toContainText('This is the advertised rent. No student has told us yet what they really pay.')
  await expect(cost).toContainText('₹7,000 was the advertised rent on')
  await expect(cost.locator('dl > div').filter({ hasText: 'Electricity' })).toContainText('Ask the PG')
  await expect(cost.locator('dl > div').filter({ hasText: 'Refund due' })).toContainText('30 days after leaving')
  await expect(cost).toContainText('It is not a law, so agree on a date before you pay.')
  await expect(page.getByRole('complementary', { name: 'Before you pay' }).getByRole('listitem')).toHaveCount(4)
  await open(page, 'Test PG 4')
  await expect(page.locator('.pg-about')).toHaveText('Girls, Green Valley. Details not checked')
  await expect(page.getByText('We have not checked these details yet. Ask the PG before you decide.')).toBeVisible()
})

test('what the list knows is there at once, also when the server is slow', async ({ page }) => {
  await page.goto('/pgs')
  await expect(page.getByRole('link', { name: 'Test PG 1', exact: true })).toBeVisible()
  let go
  await page.route('**/api/pgs/*', (r) => { go = () => r.continue() })
  await page.getByRole('link', { name: 'Test PG 1', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 1' })).toBeVisible()
  await expect(page.getByText('₹7,000').first()).toBeVisible()
  await expect(page.locator('#rules')).toHaveCount(0)
  go()
  await expect(page.locator('#rules')).toContainText('Breakfast and dinner')
  await expect(page.locator('.known.deposit')).toHaveText('₹14,000 deposit')
})

test('it keeps the sky of its card, also after a reload and in a new tab, and the arrow leads back to the same place', async ({ page, context }) => {
  await page.goto('/pgs')
  await expect(page.locator('.card').first()).toBeVisible()
  const top = (p) => p.evaluate(() => document.querySelector('meta[name=theme-color]').content)
  const card = page.getByRole('link', { name: 'Test PG 4', exact: true })
  await card.scrollIntoViewIfNeeded()
  const from = await page.evaluate(() => Math.round(window.scrollY))
  expect(from).toBeGreaterThan(0)
  await card.click()
  await expect(page.locator('#rules')).toBeVisible()
  const sky = await top(page)
  const other = await context.newPage()
  await other.goto(page.url())
  await expect(other.locator('#rules')).toBeVisible()
  expect(await top(other)).toBe(sky)
  await page.reload()
  await expect(page.locator('#rules')).toBeVisible()
  expect(await top(page)).toBe(sky)
  // Two sections further, the arrow still leads to the list, and to the same place in it.
  await page.locator('.pg-names').getByRole('link', { name: 'Real cost' }).click()
  await page.locator('.pg-bar').getByRole('link', { name: 'Deposit' }).click()
  await page.locator('main').getByRole('link', { name: 'All PGs' }).click()
  await expect(page).toHaveURL('/pgs')
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(from)
})

test('loading, a failure and no internet stand on the same sky, and each offers a way on', async ({ page }) => {
  const id = await pgNamed(page, 'Test PG 1')
  let answers = () => {}
  await page.route('**/api/pgs/*', (r) => answers(r))
  await page.goto(`/pgs/${id}`)
  await expect(page.locator('main').getByRole('status', { name: 'Loading' }).first()).toBeVisible()
  await expect(page.locator('main').getByRole('link', { name: 'All PGs' })).toBeVisible()
  answers = (r) => r.fulfill({ status: 500, json: {} })
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'This PG did not load' })).toBeVisible()
  await expect(page.getByText('This is our fault, not yours.')).toBeVisible()
  answers = (r) => r.continue()
  await page.getByRole('button', { name: 'Try now' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 1' })).toBeVisible()
})

test('without internet it shows what the last list said, and since when', async ({ page }) => {
  await page.goto('/pgs')
  await expect(page.locator('.card').first()).toBeVisible()
  const id = await pgNamed(page, 'Test PG 1')
  await page.route('**/api/**', (r) => r.abort())
  await page.goto(`/pgs/${id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 1' })).toBeVisible()
  await expect(page.getByText(/You are offline\. We saved this on \d+ \w+\./)).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('The rest of this page loads by itself when you are back online.', { timeout: 10_000 })
  // It does not say "not known" about something that only did not load.
  await expect(page.locator('main')).not.toContainText('Not known yet')
  await page.unroute('**/api/**')
  await page.getByRole('button', { name: 'Try now' }).click()
  await expect(page.locator('#rules')).toContainText('Breakfast and dinner')
  await expect(page.getByText('You are offline')).toHaveCount(0)
})

test('on a phone it has its own row at the top: back, share and compare', async ({ page }) => {
  await page.setViewportSize(phone)
  await open(page)
  await expect(page.getByRole('link', { name: 'Amanat', exact: true })).toBeHidden()
  const compare = page.locator('.pg-tools').getByRole('button', { name: 'Compare Test PG 1' })
  const share = page.getByRole('button', { name: 'Share' })
  const before = await share.boundingBox()
  await compare.click()
  await expect(compare).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Test PG 1 is picked. Now pick one or two more.')).toBeVisible()
  expect(await share.boundingBox()).toEqual(before)
  await open(page, 'Test PG 2')
  await page.locator('.pg-tools').getByRole('button', { name: 'Compare Test PG 2' }).click()
  await page.locator('.pg-tools').getByRole('link', { name: 'Compare 2' }).click()
  await expect(page).toHaveURL('/compare')
})

test('sharing copies the plain address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page)
  await page.locator('.pg-names').getByRole('link', { name: 'Rules' }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url().split('#')[0])
})
