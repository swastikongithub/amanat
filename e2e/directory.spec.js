import { expect, test } from '@playwright/test'

const list = '**/api/pgs?*'

const all = (page, name) => page.getByRole('heading', { level: 2, name, exact: true })
const say = (page) => page.getByRole('heading', { level: 1 })
const card = (page, name) => page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) })
// Opens one choice of the sentence, picks, and presses the button that says how many PGs there are.
async function choose(page, choice, option, show) {
  await say(page).getByRole('button', { name: choice }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('radio', { name: option, exact: true }).check()
  await sheet.getByRole('button', { name: show, exact: true }).click()
  await expect(sheet).toHaveCount(0)
}

test('a visitor chooses, and the address keeps the choices, also after Back', async ({ page }) => {
  await page.goto('/pgs')
  await expect(all(page, 'All 5 PGs')).toBeVisible()
  await expect(say(page)).toHaveText('5 PGs for anyone in both areas at any cost')
  await choose(page, 'anyone', 'Girls', 'Show 3 PGs')
  // A co-living PG takes girls too, and says what it is.
  await expect(card(page, 'Test PG 3')).toContainText('Co-living, Law Gate, 5 min')
  await choose(page, 'both areas', 'Green Valley', 'Show 2 PGs')
  await expect(all(page, '2 PGs')).toBeVisible()
  await choose(page, 'any cost', '₹7,000', 'Show 1 PG')
  await expect(say(page)).toHaveText('1 PG for girls in Green Valley up to ₹7,000')
  await expect(card(page, 'Test PG 4')).toContainText('Details not checked')
  await expect(page).toHaveURL(/who=girls.*area=Green.*max=7000/)
  await page.reload()
  await expect(all(page, '1 PG')).toBeVisible()
  await page.getByRole('link', { name: 'Test PG 4', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 4' })).toBeVisible()
  await page.goBack()
  await expect(say(page)).toHaveText('1 PG for girls in Green Valley up to ₹7,000')
})

test('a choice shows its result at once, also when the server is slow', async ({ page }) => {
  await page.goto('/pgs')
  await expect(all(page, 'All 5 PGs')).toBeVisible()
  await page.route(list, async (r) => { await new Promise((done) => setTimeout(done, 3000)); await r.continue().catch(() => {}) })
  await say(page).getByRole('button', { name: 'both areas' }).click()
  await page.getByRole('radio', { name: 'Green Valley' }).check()
  await expect(all(page, '2 PGs')).toBeVisible({ timeout: 1000 })
  await expect(page.locator('.cards h3')).toHaveText(['Test PG 2', 'Test PG 4'])
})

test('in the white list the picture and the words of a PG open it, not only its name', async ({ page }) => {
  await page.goto('/pgs')
  const name = page.getByRole('heading', { level: 1, name: 'Test PG 3' })
  for (const y of [100, -8]) {
    const box = await card(page, 'Test PG 3').boundingBox()
    await card(page, 'Test PG 3').click({ position: { x: 40, y: y > 0 ? y : box.height + y } })
    await expect(name).toBeVisible()
    await page.goBack()
    await expect(all(page, 'All 5 PGs')).toBeVisible()
  }
  await card(page, 'Test PG 3').getByRole('button', { name: /^Compare/ }).click()
  await expect(card(page, 'Test PG 3').getByRole('button', { pressed: true })).toBeVisible()
  await expect(page).toHaveURL(/\/pgs$/)
})

test('the link back from a PG keeps the choices', async ({ page }) => {
  await page.goto('/pgs?area=Law+Gate')
  await page.getByRole('link', { name: 'Test PG 1', exact: true }).click()
  await page.locator('main').getByRole('link', { name: 'All PGs' }).click()
  await expect(say(page)).toHaveText('3 PGs for anyone in Law Gate at any cost')
})

test('the order of the list is chosen in a sheet, and stays in the address', async ({ page }) => {
  await page.goto('/pgs')
  const names = page.locator('.cards h3')
  await expect(names).toHaveText(['Test PG 3', 'Test PG 1', 'Test PG 5', 'Test PG 2', 'Test PG 4'])
  await page.getByRole('button', { name: 'Shortest walk first' }).click()
  const sheet = page.getByRole('dialog', { name: 'Which PGs come first?' })
  // Without ratings there is nothing about deposits or reviews to choose.
  await expect(sheet.getByRole('radio')).toHaveCount(2)
  await sheet.getByRole('radio', { name: 'Lowest cost first' }).check()
  await sheet.getByRole('button', { name: 'Show 5 PGs' }).click()
  await expect(names).toHaveText(['Test PG 4', 'Test PG 1', 'Test PG 2', 'Test PG 3', 'Test PG 5'])
  await expect(page).toHaveURL(/sort=cost/)
})

test('when nothing fits, it says which choice is in the way, and the nearest change is one press away', async ({ page }) => {
  await page.goto('/pgs?area=Law+Gate&max=5000')
  await expect(all(page, 'No PG fits all of that')).toBeVisible()
  await expect(page.getByText('The cost is in the way. The lowest that fits is ₹7,000 a month.')).toBeVisible()
  await page.getByRole('button', { name: 'Show 1 PG up to ₹7,000' }).click()
  await expect(say(page)).toHaveText('1 PG for anyone in Law Gate up to ₹7,000')
  await page.goto('/pgs?q=zzz')
  await expect(page.getByText('No PG here has “zzz” in its name.')).toBeVisible()
  await page.getByRole('button', { name: 'Show all names' }).click()
  await expect(all(page, 'All 5 PGs')).toBeVisible()
  await expect(page).toHaveURL('/pgs')
})

test('the cost is Any, or a round amount that makes a difference', async ({ page }) => {
  await page.goto('/pgs')
  await say(page).getByRole('button', { name: 'any cost' }).click()
  const sheet = page.getByRole('dialog', { name: 'What can you pay each month?' })
  await expect(sheet.getByRole('radio')).toHaveCount(3)
  await expect(sheet.getByRole('radio', { name: 'Any' })).toBeChecked()
  for (const amount of ['₹7,000', '₹9,000']) await expect(sheet.getByRole('radio', { name: amount })).toHaveCount(1)
  await sheet.getByRole('radio', { name: '₹7,000' }).check()
  await sheet.getByRole('button', { name: 'Show 2 PGs' }).click()
  await expect(all(page, '2 PGs')).toBeVisible()
  await say(page).getByRole('button', { name: '₹7,000' }).click()
  await sheet.getByRole('button', { name: 'Clear' }).click()
  await sheet.getByRole('button', { name: 'Show 5 PGs' }).click()
  await expect(page).toHaveURL('/pgs')
})

test('a sheet offers the way out too', async ({ page }) => {
  await page.goto('/pgs?max=5000')
  await say(page).getByRole('button', { name: '₹5,000' }).click()
  const sheet = page.getByRole('dialog', { name: 'What can you pay each month?' })
  await expect(sheet.getByRole('radio', { name: '₹5,000' })).toBeChecked()
  await expect(sheet.getByText('The lowest that fits is ₹6,500 a month.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Show 1 PG up to ₹6,500' }).click()
  await expect(all(page, '1 PG')).toBeVisible()
})

test('an empty list invites the first PG', async ({ page }) => {
  await page.route(list, (r) => r.fulfill({ json: { total: 0, pgs: [] } }))
  await page.goto('/pgs')
  await expect(page.getByText('There are no PGs on the list yet')).toBeVisible()
  await expect(page.locator('main').getByRole('link', { name: 'Tell us its name' })).toHaveAttribute('href', '/pgs/new')
  await expect(page.getByRole('button', { name: 'Show all PGs' })).toHaveCount(0)
})

test('while the list loads, the layout is already there', async ({ page }) => {
  let answer
  await page.route(list, (r) => { answer = () => r.continue() })
  await page.goto('/pgs')
  await expect(page.getByRole('status', { name: 'Loading PGs' })).toBeVisible()
  answer()
  await expect(all(page, 'All 5 PGs')).toBeVisible()
})

test('when the server fails, it says whose fault it is and keeps the choices', async ({ page }) => {
  let broken = true
  await page.route(list, (r) => (broken ? r.fulfill({ status: 500, json: { error: { code: 'server' } } }) : r.continue()))
  await page.goto('/pgs?area=Law+Gate')
  await expect(page.getByRole('heading', { name: 'The list did not load' })).toBeVisible()
  await expect(page.getByText('This is our fault, not yours. Your choices are kept.')).toBeVisible()
  await expect(say(page)).toHaveText('PGs for anyone in Law Gate at any cost')
  broken = false
  await page.getByRole('button', { name: 'Try now' }).click()
  await expect(all(page, '3 PGs')).toBeVisible()
})

test('offline, it shows the saved list and its date, then recovers', async ({ page, context }) => {
  await page.goto('/pgs')
  await expect(all(page, 'All 5 PGs')).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByText(/No internet\. This list is from \d+:\d\d [ap]m/)).toBeVisible()
  await say(page).getByRole('button', { name: 'both areas' }).click()
  await page.getByRole('dialog').getByRole('radio', { name: 'Law Gate' }).check()
  await page.keyboard.press('Escape')
  // The choices work on the saved list too: a PG in the other area is gone.
  await expect(card(page, 'Test PG 1')).toBeVisible()
  await expect(card(page, 'Test PG 2')).toHaveCount(0)
  await context.setOffline(false)
  await expect(all(page, '3 PGs')).toBeVisible()
  await expect(page.getByText('No internet')).toHaveCount(0)
})

test('one PG shows what we know, and says what we do not know', async ({ page }) => {
  await page.goto('/pgs?q=pg+5')
  await page.getByRole('link', { name: 'Test PG 5', exact: true }).click()
  await expect(page.getByText('This PG may be closed.')).toBeVisible()
  await expect(page.getByText('We do not know yet if this PG gives deposits back.')).toBeVisible()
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
  const pick = (n) => page.getByRole('button', { name: `Compare Test PG ${n}` })
  for (const n of [1, 2, 3, 4]) await pick(n).click()
  // The fourth one lets go of the first, says so, and it can be undone.
  await expect(pick(1)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByText('You can compare 3 PGs. Test PG 1 is out.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(pick(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(pick(1)).toHaveText('Added')
  await page.locator('.tray').getByRole('link', { name: 'Compare 3 PGs' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare 3 PGs' })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Deposit / })).toContainText('₹8,500 Lowest')
  await expect(page.getByRole('row', { name: /^On foot to LPU/ })).toContainText('5 min Nearest')
  await page.getByRole('button', { name: 'Change these PGs' }).click()
  const sheet = page.getByRole('dialog', { name: 'Which PGs?' })
  await sheet.getByRole('button', { name: 'Compare Test PG 2' }).click()
  await sheet.getByRole('button', { name: 'Compare Test PG 5' }).click()
  await sheet.getByRole('button', { name: 'Compare 3 PGs' }).click()
  await expect(page.getByRole('link', { name: 'Test PG 5' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Test PG 2' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Test PG 5' })).toBeVisible()
})

test('Compare shows what differs, folds away what is the same, and says when a PG is gone', async ({ page }) => {
  await page.goto('/pgs')
  for (const n of [1, 2]) await page.getByRole('button', { name: `Compare Test PG ${n}` }).click()
  await page.route('**/api/pgs/*', async (r) => {
    const { pg } = await (await r.fetch()).json()
    await r.fulfill({ json: { pg: { ...pg, facts: { wifi: 'Included', meals: pg.name } } } })
  })
  await page.goto('/compare')
  await expect(page.getByRole('row', { name: /^Meals/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Wi-Fi/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Show 5 things that are the same' }).click()
  await expect(page.getByRole('row', { name: /^Wi-Fi/ })).toContainText('Included')
  await expect(page.getByRole('button', { name: 'Hide what is the same' })).toHaveAttribute('aria-expanded', 'true')
  await page.unroute('**/api/pgs/*')
  const { id } = (await page.evaluate(() => JSON.parse(localStorage.getItem('amanat.compare'))))[0]
  await page.route(`**/api/pgs/${id}`, (r) => r.fulfill({ status: 404, json: { error: { code: 'not_found' } } }))
  await page.reload()
  await expect(page.getByText('This PG is no longer on the list.')).toBeVisible()
  await page.getByRole('button', { name: 'Remove Test PG 1' }).click()
  await expect(page.getByText('This PG is no longer on the list.')).toHaveCount(0)
})

test('Compare without a PG says what it is for, and a failed load can be tried again', async ({ page }) => {
  await page.goto('/compare')
  await expect(page.getByText('Choose two or three PGs, and see them side by side.')).toBeVisible()
  await page.getByRole('button', { name: 'Choose PGs' }).click()
  const sheet = page.getByRole('dialog', { name: 'Which PGs?' })
  await sheet.getByRole('button', { name: 'Compare Test PG 1' }).click()
  // One alone is not a comparison: the button says what is missing.
  await sheet.getByRole('button', { name: 'Compare', exact: true }).click({ force: true })
  await expect(sheet.getByText('Pick one or two more')).toBeVisible()
  let broken = true
  await page.route('**/api/pgs/*', (r) => (broken ? r.fulfill({ status: 500, json: {} }) : r.continue()))
  await sheet.getByRole('button', { name: 'Compare Test PG 2' }).click()
  await sheet.getByRole('button', { name: 'Compare 2 PGs' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'The list did not load' })).toBeVisible()
  broken = false
  await page.getByRole('button', { name: 'Try now' }).click()
  await expect(page.getByRole('row', { name: /^A month, advertised/ })).toBeVisible()
})

test('the sentence with the filters is words with arrows, never boxes of glass', async ({ page }) => {
  await page.goto('/pgs')
  await expect(page.locator('.say').getByRole('button')).toHaveCount(3)
  for (const one of await page.locator('.say').getByRole('button').all()) expect(await one.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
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
  await page.getByRole('button', { name: 'Start my record' }).click()
  await page.getByRole('button', { name: 'Yes, I am' }).click()
  await page.getByRole('button', { name: 'student1' }).click()
  await expect(page).toHaveURL('/pgs/new')
  await expect(page.getByLabel('PG name')).toHaveValue('Test PG Lost')
  await page.getByRole('button', { name: 'Send this PG' }).click()
  await expect(page.getByText('Thank you. We will check Test PG Lost')).toBeVisible()
})
