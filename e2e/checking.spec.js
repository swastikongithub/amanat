import { expect, test } from '@playwright/test'
import { addFile, newStudent, provable, refreshFails, request, sendCase, signIn } from './helpers.js'

const staffPage = async (browser, user) => {
  const page = await (await browser.newContext()).newPage()
  await signIn(page, user, { staff: true })
  return page
}

test('a case goes from the student to two checkers, and the student sees every step', async ({ page, browser }) => {
  test.slow()
  await newStudent(page)
  await provable(page, { pg: 'Test PG 4' })

  await page.goto('/me/refund')
  await page.getByRole('link', { name: 'Add my result' }).click()
  await expect(page.getByText('One more student got nothing back from Test PG 4')).toBeVisible()
  // Nothing is sent before the button that says it is true.
  await expect(page.getByText('By sending it you say that this is true, and that these are your own records.')).toBeVisible()
  await expect(page.getByText('You sent your case about Test PG 4.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Everything here is true. Send my case' }).click()
  await expect(page.getByText('You sent your case about Test PG 4.')).toBeVisible()
  await expect(page.getByText('Records are not public yet.')).toBeVisible()

  // An admin checks the stay. Nothing opens before the question about a link to the PG.
  const admin = await staffPage(browser, 'admin')
  await admin.goto('/staff')
  await admin.getByRole('link', { name: /^Deposit case, nothing returned.*Test PG 4,/ }).click()
  await expect(admin.getByText('Did you ever live in Test PG 4')).toBeVisible()
  await expect(admin.getByText('₹14,000')).toHaveCount(0)
  await admin.getByRole('button', { name: 'No, I have no link to it' }).click()
  await expect(admin.getByText('0, so two checkers must agree')).toBeVisible()
  const address = new URL(admin.url()).pathname
  await admin.getByRole('link', { name: 'Check the stay' }).click()

  // Nothing is chosen and nothing is marked before a person presses.
  await expect(admin.getByRole('radio', { checked: true })).toHaveCount(1)
  await expect(admin.getByRole('radio', { name: 'Rent agreement' })).toBeChecked()
  await expect(admin.getByRole('button', { name: /^(Looks right|On a paper)/ })).toHaveCount(4)
  await expect(admin.getByRole('button', { pressed: true })).toHaveCount(0)
  await admin.getByRole('radio', { name: 'The stay is proven' }).check()
  await admin.getByRole('button', { name: 'Save decision' }).click()
  await expect(admin.getByRole('alert')).toContainText('Mark a paper that names the student')
  await admin.getByRole('button', { name: 'Open the file: Rent agreement' }).click()
  await expect(admin.getByRole('img', { name: 'Rent agreement' })).toBeVisible()
  await admin.getByRole('button', { name: 'Looks right: Rent agreement' }).click()
  for (const month of await admin.getByRole('button', { name: /^Looks right: the payment for/ }).all()) await month.click()
  await admin.getByRole('button', { name: /^On a paper of this PG: .*@upi/ }).click()
  await expect(admin.getByRole('button', { pressed: true })).toHaveCount(4)
  await admin.getByRole('button', { name: 'Save decision' }).click()
  await expect(admin.getByText('This stay is proven.')).toBeVisible()

  // The owner cannot be reached twice, so the case goes on with two checkers.
  await admin.goto(address)
  await admin.getByRole('radio', { name: 'Phone call' }).check()
  for (const time of ['first', 'second']) {
    await admin.getByLabel('What happened').fill(`Nobody answered the ${time} call`)
    await admin.getByRole('button', { name: 'I could not reach them' }).click()
    await expect(admin.getByText(`Nobody answered the ${time} call`)).toBeVisible()
  }
  await expect(admin.getByText('two checkers must agree', { exact: false }).first()).toBeVisible()

  for (const user of ['reviewer', 'reviewer2']) {
    const checker = await staffPage(browser, user)
    await checker.goto(address)
    await checker.getByRole('button', { name: 'No, I have no link to it' }).click()
    await checker.getByRole('button', { name: 'Save decision' }).click()
    await expect(checker.getByRole('alert')).toHaveText('Choose a decision.')
    await checker.getByRole('radio', { name: 'Count it' }).check()
    await checker.getByLabel('Reason').fill('The paper and both payments match.')
    await checker.getByRole('button', { name: 'Save decision' }).click()
    await expect(checker.getByText(user === 'reviewer' ? 'You chose “Count it”. Another checker must agree.' : 'This case counts.')).toBeVisible()
    await checker.context().close()
  }

  await page.reload()
  await expect(page.getByText('Your case counts. It joins the record on the 1st of the next month.')).toBeVisible()
  await expect(page.getByText('The paper and both payments match.')).toBeVisible()
  await page.goto('/me/proof')
  await expect(page.getByText('Your stay is proven.')).toBeVisible()
  await expect(page.getByText(/^An admin opened your file “Rent agreement”/)).toBeVisible()

  await admin.goto('/staff/log')
  await expect(admin.getByRole('row', { name: /Marked a stay at Test PG 4 as proven/ })).toBeVisible()
  await expect(admin.getByRole('row', { name: /Opened a file, Rent agreement, for Test PG 4/ })).toBeVisible()
  await admin.context().close()
})

test('a checker with a link to the PG never sees it again', async ({ page, browser }) => {
  await newStudent(page)
  await sendCase(page, { pg: 'Test PG 3' })
  const checker = await staffPage(browser, 'reviewer')
  await checker.goto('/staff')
  await checker.getByRole('link', { name: /^Proof of a stay.*Test PG 3,/ }).first().click()
  await checker.getByRole('button', { name: 'Yes, I have a link' }).click()
  await expect(checker.getByText('You have a link to this PG, so other checkers look after it.')).toBeVisible()
  await checker.getByRole('link', { name: 'Back to the list' }).click()
  await expect(checker.getByRole('heading', { level: 1, name: 'To check' })).toBeVisible()
  await expect(checker.getByRole('status', { name: /Loading/ })).toHaveCount(0)
  await expect(checker.getByRole('link', { name: /Test PG 3,/ })).toHaveCount(0)
  // A checker has no list of PGs, messages or log.
  await expect(checker.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText(['To check'])
  await checker.context().close()
})

test('the queue says how much waits, and shows one kind at a time', async ({ page, browser }) => {
  await newStudent(page)
  await sendCase(page)
  const checker = await staffPage(browser, 'reviewer')
  await checker.goto('/staff')
  const rows = checker.locator('main').getByRole('listitem')
  await expect(rows.first()).toBeVisible()
  await expect(checker.getByRole('heading', { level: 1 })).toHaveText(`${await rows.count()} to check`)
  await checker.getByRole('radio', { name: /^Stays, / }).check()
  const kinds = await rows.locator('b').allTextContents()
  expect(kinds.length).toBeGreaterThan(0)
  expect([...new Set(kinds)]).toEqual(['Proof of a stay'])
  await checker.context().close()
})

test('a student can take a case back, and change things again', async ({ page }) => {
  await newStudent(page)
  // A PG of its own: other tests look through all cases of Test PG 1, and this one disappears.
  await sendCase(page, { pg: 'Test PG 5' })
  await page.goto('/me/last-day')
  await expect(page.getByText('You sent your case, so your dates, cuts and files stay as they are.')).toBeVisible()
  await page.getByRole('link', { name: 'See where my case is' }).click()
  await page.getByRole('button', { name: 'Take my case back' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Add your case to the record' })).toBeVisible()
  await page.goto('/me/last-day')
  await expect(page.getByText('You sent your case')).toHaveCount(0)
})

test('a case that was left out says why, and can be sent again', async ({ page, browser }) => {
  await newStudent(page)
  await provable(page, { pg: 'Test PG 1' })
  await request(page, 'POST', `/stays/${(await request(page, 'GET', '/stays')).stays[0].id}/case`, { true: true })
  const admin = await staffPage(browser, 'admin')
  const stay = (await request(page, 'GET', '/stays')).stays[0]
  // Everything a checker does before the decision, through the API.
  const { items } = await request(admin, 'GET', '/staff/check')
  let id
  for (const i of items.filter((x) => x.kind === 'case' && x.pg === 'Test PG 1')) {
    await request(admin, 'POST', `/staff/check/cases/${i.id}/declare`, { free: true })
    if ((await request(admin, 'GET', `/staff/check/cases/${i.id}`)).stay === stay.id) id = i.id
  }
  await request(admin, 'PUT', `/staff/check/stays/${stay.id}`, { decision: 'proven', papers: [stay.files.find((f) => f.type === 'agreement').id], months: stay.payments.map((p) => p.month), receipts: [], payees: [{ name: stay.payments[0].payee, onDocument: true }], reason: '' })
  for (const note of ['first try', 'second try']) await request(admin, 'POST', `/staff/check/cases/${id}/notify`, { how: 'phone', reached: false, note })
  for (const user of ['admin', 'reviewer2']) {
    const checker = await staffPage(browser, user)
    await request(checker, 'POST', `/staff/check/cases/${id}/declare`, { free: true })
    await request(checker, 'POST', `/staff/check/cases/${id}/decide`, { decision: 'excluded', reason: 'Test: the agreement names another PG.' })
    await checker.context().close()
  }
  await page.goto('/me/share')
  await expect(page.getByText('Test: the agreement names another PG.')).toBeVisible()
  // It was left out, so the last step never came.
  await expect(page.getByRole('listitem').filter({ hasText: 'A checker reads both sides' })).toContainText('Done')
  await expect(page.getByRole('listitem').filter({ hasText: 'Your case counts' })).not.toContainText(/Done|Now/)
  await page.getByRole('button', { name: 'Add better proof, then send it again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Add your case to the record' })).toBeVisible()
  await admin.context().close()
})

test('a checker keeps the marks when a refresh fails, and never gets a link that has ended', async ({ page }) => {
  await newStudent(page)
  const stay = await provable(page)
  await addFile(page, stay, { type: 'police_form' }, Buffer.from('%PDF-1.7\n%%EOF'))
  await request(page, 'POST', `/stays/${stay}/case`, { true: true })
  await signIn(page, 'admin', { staff: true })
  await request(page, 'POST', `/staff/check/stays/${stay}/declare`, { free: true })
  await page.clock.install()
  await page.goto(`/staff/stays/${stay}`)
  const mark = page.getByRole('button', { name: 'Looks right: Rent agreement' })
  await mark.click()
  await page.getByLabel('Reason', { exact: true }).fill('Half a reason')
  await refreshFails(page, `**/api/staff/check/stays/${stay}`, 1)
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Reason', { exact: true })).toHaveValue('Half a reason')
  await expect(page.getByRole('alert')).toHaveCount(0)

  await page.getByRole('radio', { name: 'Police form' }).check()
  const open = page.getByRole('button', { name: 'Open the file: Police form' })
  await open.click()
  await expect(page.getByRole('link', { name: 'Open the PDF' })).toBeVisible()
  // The server closes a link after 5 minutes.
  await page.clock.runFor(4 * 60_000)
  await expect(open).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open the PDF' })).toHaveCount(0)
})

test('a call to the owner whose answer was lost is one try, not two', async ({ page }) => {
  await newStudent(page)
  const stay = await sendCase(page)
  await signIn(page, 'admin', { staff: true })
  const { items } = await request(page, 'GET', '/staff/check')
  let id
  for (const i of items.filter((x) => x.kind === 'case' && x.pg === 'Test PG 1')) {
    await request(page, 'POST', `/staff/check/cases/${i.id}/declare`, { free: true })
    if ((await request(page, 'GET', `/staff/check/cases/${i.id}`)).stay === stay) id = i.id
  }
  const { files, payments } = await request(page, 'GET', `/staff/check/stays/${stay}`)
  await request(page, 'PUT', `/staff/check/stays/${stay}`, {
    decision: 'proven', papers: [files.find((f) => f.type === 'agreement').id], months: payments.map((p) => p.month), receipts: [], payees: [{ name: payments[0].payee, onDocument: true }], reason: '',
  })
  await page.goto(`/staff/cases/${id}`)
  await page.getByRole('radio', { name: 'Phone call' }).check()
  await page.getByLabel('What happened').fill('Nobody answered the first call')
  await page.route('**/notify', async (r) => { await r.fetch(); await r.abort() }, { times: 1 })
  const tried = page.getByRole('button', { name: 'I could not reach them' })
  await tried.click()
  await expect(page.getByRole('alert')).toHaveText('It was not saved. Try again.')
  await tried.click()
  await expect(page.getByText('Nobody answered the first call')).toHaveCount(1)
  // The owner still has a second try, and the next press needs new words.
  await expect(page.getByLabel('What happened')).toHaveValue('')
  expect((await request(page, 'GET', `/staff/check/cases/${id}`)).state).toBe('submitted')
})

test('under an open photo stands what a computer read, and it decides nothing', async ({ page, browser }) => {
  await newStudent(page)
  const stay = await provable(page, { pg: 'Test PG 1' })
  await request(page, 'POST', `/stays/${stay}/case`, { true: true })
  const checker = await staffPage(browser, 'admin')
  await request(checker, 'POST', `/staff/check/stays/${stay}/declare`, { free: true })
  await checker.goto(`/staff/stays/${stay}`)
  await expect(checker.getByRole('button', { name: 'Open the file: Rent agreement' })).toBeVisible()
  await expect(checker.getByText('The computer looks for what the student typed')).toHaveCount(0)

  // The facts stand there before the answer comes, so nothing moves when it does.
  let go
  await checker.route('**/reading?*', async (r) => { await new Promise((ok) => { go = ok }); await r.continue() })
  await checker.getByRole('button', { name: 'Open the file: Rent agreement' }).click()
  await expect(checker.getByRole('row', { name: 'PG: Test PG 1 Reading' })).toBeVisible()
  await expect(checker.getByRole('status').filter({ hasText: 'A computer is reading this file.' })).toBeVisible()
  const below = () => checker.getByRole('button', { name: 'Looks right: Rent agreement' }).evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
  await checker.getByRole('img', { name: 'Rent agreement' }).evaluate((el) => el.decode())
  const before = await below()
  await expect.poll(() => typeof go).toBe('function')
  go()
  await expect(checker.getByRole('row', { name: 'PG: Test PG 1 Found' })).toBeVisible()
  await expect(checker.getByRole('row', { name: /^Deposit ₹14,000 It read ₹38,000$/ })).toBeVisible()
  await expect(checker.getByRole('row', { name: /^Moved in on .* It read 3 March 2025$/ })).toBeVisible()
  await expect(checker.getByRole('row', { name: /^Student: Test Student .* It did not find it$/ })).toBeVisible()
  await expect(checker.getByRole('status').filter({ hasText: 'An Aadhaar number may be visible' })).toBeVisible()
  expect(await below()).toBe(before)
  // Nothing is marked and nothing is chosen by it.
  await expect(checker.getByRole('button', { pressed: true })).toHaveCount(0)
  await expect(checker.getByRole('radio', { checked: true })).toHaveCount(1)
  await checker.context().close()
})

test('long accounts stay on the screen of a phone, and an old link is not called a failure of the computer', async ({ page, browser }) => {
  await newStudent(page)
  const stay = await provable(page, { pg: 'Test PG 1' })
  await request(page, 'POST', `/stays/${stay}/case`, { true: true })
  const checker = await staffPage(browser, 'admin')
  await checker.setViewportSize({ width: 360, height: 640 })
  await request(checker, 'POST', `/staff/check/stays/${stay}/declare`, { free: true })
  await checker.route(`**/api/staff/check/stays/${stay}`, async (r) => {
    const body = await (await r.fetch()).json()
    for (const f of body.files) if (f.facts) f.facts = [{ kind: 'payee', value: `${'a'.repeat(60)}@upi` }, { kind: 'transactionId', value: '1'.repeat(40) }]
    return r.fulfill({ json: body })
  })
  await checker.route('**/reading?*', (r) => r.fulfill({ status: 404, json: { error: { code: 'not_found' } } }))
  await checker.goto(`/staff/stays/${stay}`)
  await checker.getByRole('button', { name: 'Open the file: Rent agreement' }).click()
  await expect(checker.getByRole('status').filter({ hasText: 'Load the page again to compare it.' })).toBeVisible()
  await expect(checker.getByRole('cell', { name: 'Not read' })).toHaveCount(2)
  const { past, narrowest } = await checker.getByRole('cell', { name: 'Not read' }).evaluateAll((all) => { const boxes = all.map((el) => el.getBoundingClientRect()); return { past: Math.max(...boxes.map((b) => b.right)) - innerWidth, narrowest: Math.min(...boxes.map((b) => b.width)) } })
  expect(past).toBeLessThanOrEqual(0)
  expect(narrowest).toBeGreaterThan(80)
  await checker.context().close()
})

test('a PDF is read too, and the note says that a long one is not read to its end', async ({ page, browser }) => {
  await newStudent(page)
  const stay = await provable(page, { pg: 'Test PG 1' })
  await addFile(page, stay, { type: 'agreement' }, Buffer.from('%PDF-1.7\n%%EOF'))
  await request(page, 'POST', `/stays/${stay}/case`, { true: true })
  const checker = await staffPage(browser, 'admin')
  await request(checker, 'POST', `/staff/check/stays/${stay}/declare`, { free: true })
  await checker.goto(`/staff/stays/${stay}`)
  await checker.getByRole('button', { name: 'Open the file: Rent agreement' }).last().click()
  await expect(checker.getByRole('link', { name: 'Open the PDF' })).toBeVisible()
  await expect(checker.getByRole('row', { name: 'PG: Test PG 1 Found' })).toBeVisible()
  await expect(checker.getByText('Of a long PDF it reads only the first pages.')).toBeVisible()
  await checker.context().close()
})

test('when the computer cannot read a photo, the checker works as always', async ({ page, browser }) => {
  await newStudent(page)
  const stay = await provable(page, { pg: 'Test PG 1' })
  await request(page, 'POST', `/stays/${stay}/case`, { true: true })
  const checker = await staffPage(browser, 'admin')
  await request(checker, 'POST', `/staff/check/stays/${stay}/declare`, { free: true })
  await checker.route('**/reading?*', (r) => r.fulfill({ status: 503, json: { error: { code: 'not_read' } } }))
  await checker.goto(`/staff/stays/${stay}`)
  await checker.getByRole('button', { name: 'Open the file: Rent agreement' }).click()
  await expect(checker.getByRole('status').filter({ hasText: 'The computer could not read this file. Check it as always.' })).toBeVisible()
  await expect(checker.getByRole('row', { name: 'PG: Test PG 1 Not read' })).toBeVisible()
  await expect(checker.getByRole('img', { name: 'Rent agreement' })).toBeVisible()
  await checker.getByRole('button', { name: 'Looks right: Rent agreement' }).click()
  await expect(checker.getByRole('button', { pressed: true })).toHaveCount(1)
  await checker.context().close()
})
