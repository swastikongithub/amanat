import { expect, test } from '@playwright/test'
import { PIXEL, addFile, addStay, daysAgo, fitsEverywhere, monthsAgo, newOwner, newStudent, openCheck, otherStudent, pgNamed, provable, refreshFails, request, signIn } from '../helpers.js'

const words = { scores: [3, 4, 4, 4, 5], text: 'Test words for a review. Dinner repeats every three days.', when: 'after' }
const review = async (page, options) => { const stay = await provable(page, options); await request(page, 'POST', `/stays/${stay}/review`, words); return stay }
const openPg = async (page, name) => { await page.goto(`/pgs/${await pgNamed(page, name)}`); await expect(page.getByRole('heading', { level: 1, name })).toBeVisible() }

const PAGES = {
  'find a PG': () => '/pgs',
  'a PG with a full record': async (page) => `/pgs/${await pgNamed(page, 'Test PG 1')}`,
  'a PG with too few cases': async (page) => `/pgs/${await pgNamed(page, 'Test PG 4')}`,
  'a PG without records': async (page) => `/pgs/${await pgNamed(page, 'Test PG 5')}`,
  'one owner': async (page) => `/owners/${(await request(page, 'GET', `/pgs/${await pgNamed(page, 'Test PG 1')}`)).pg.operator.id}`,
  'write a review, first the stay': async (page) => { await newStudent(page); return `/pgs/${await pgNamed(page, 'Test PG 1')}/review` },
  'write a review': async (page) => { await newStudent(page); await provable(page, { left: 0 }); return `/pgs/${await pgNamed(page, 'Test PG 1')}/review` },
  'my reviews': async (page) => { await newStudent(page); await review(page, { left: 0 }); return '/me/reviews' },
  'my reviews, none yet': async (page) => { await newStudent(page); return '/me/reviews' },
  'my reviews, a stay and no review': async (page) => { await newStudent(page); await addStay(page); return '/me/reviews' },
  'My deposit with a review box': async (page) => { await newStudent(page); await addStay(page); return '/me' },
  'an owner’s page with a record and reviews': async (page) => { await newOwner(page, 'Test PG 1'); return '/owner' },
  'staff, words of an owner': async (page) => {
    await newOwner(page, 'Test PG 3')
    await request(page, 'POST', `/owner/pgs/${await pgNamed(page, 'Test PG 3')}/says`, { text: 'Test words beside the record.' })
    return openCheck(page, 'words', { pg: 'Test PG 3' })
  },
  'staff, one review': async (page) => { await newStudent(page); await review(page); return openCheck(page, 'review') },
}
for (const [name, path] of Object.entries(PAGES)) test(`${name}: fits at every width and is accessible`, async ({ page }) => fitsEverywhere(page, await path(page)))

test('the headings of My deposit stay where they are when someone goes from Refund to My reviews', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  const left = async () => (await page.getByRole('heading', { level: 1 }).boundingBox()).x
  await page.goto('/me/refund')
  // Both pages show their title while they load, and then draw it again: measure only the finished page.
  await expect(page.getByRole('link', { name: 'Plan my leaving date' })).toBeVisible()
  const before = await left()
  await page.getByRole('link', { name: 'My reviews' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'My reviews' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Write a review' })).toBeVisible()
  expect(await left()).toBe(before)
})

test('staff read when a review goes live in words about the student', async ({ page }) => {
  await newStudent(page)
  await review(page)
  await page.goto(await openCheck(page, 'review'))
  await expect(page.getByText('After the student moves out')).toBeVisible()
  await expect(page.getByText('After I move out')).toHaveCount(0)
})

test('the list shows counts and real costs, most deposits returned first', async ({ page }) => {
  await page.goto('/pgs')
  const cards = page.locator('main li.card')
  await expect(cards.nth(0)).toContainText('Test PG 2')
  await expect(cards.nth(0)).toContainText('5 of 5 got all of it back')
  await expect(cards.nth(1)).toContainText('9 of 12 got all of it back')
  await expect(cards.nth(1)).toContainText('₹7,850 a month')
  await expect(cards.nth(2)).toContainText('3 of 4 got all of it back')
  await expect(cards.nth(3)).toContainText('Not enough records yet')
  await expect(cards.nth(3)).toContainText('a month, advertised')
  await expect(cards.nth(4)).toContainText('No records yet')
  await expect(cards.nth(1).getByRole('img', { name: '7 on time, 2 late, 1 in part, 2 nothing' })).toBeVisible()
  await page.getByRole('button', { name: 'Most deposits returned first' }).click()
  await page.getByRole('radio', { name: 'Best reviews first' }).check()
  await page.getByRole('button', { name: 'Show 5 PGs' }).click()
  await expect(page).toHaveURL(/sort=reviews/)
  await expect(cards.nth(4)).not.toContainText('Test PG 1')
})

test('the row says what the lights mean, or that there is no record yet', async ({ page }) => {
  await page.goto('/pgs')
  const row = page.getByRole('slider', { name: 'PGs by walking time' })
  await expect(page.getByRole('heading', { level: 2, name: 'Test PG 5' })).toBeVisible()
  await expect(page.getByText('No records yet. May be closed')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lived here? Yours can be the first light' })).toHaveAttribute('href', /\/me\/start\?pg=/)
  await row.press('ArrowLeft')
  await expect(row).toHaveAttribute('aria-valuetext', 'Test PG 1. 9 of 12 got all of it back. ₹7,850 a month, really paid. 7 minutes on foot to LPU')
  await expect(page.getByText('Each light is one student')).toBeVisible()
  await expect(page.getByText('7 on time, 2 late, 1 in part, 2 nothing')).toBeVisible()
  await row.press('End')
  await expect(page.getByText('Not enough records yet. Details not checked')).toBeVisible()
})

test('on a phone each card says how many got it back, and which rent is only advertised', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/pgs')
  await expect(page.getByText('Each light is one student')).toBeVisible()
  const cards = page.locator('main li.big-card')
  await expect(cards.nth(0)).toContainText('5 of 5 got all of it back')
  await expect(cards.nth(1)).toContainText('₹7,850 a month, 7 min walk')
  await expect(cards.nth(3)).toContainText('Not enough records yet')
  await expect(cards.nth(3)).toContainText('₹6,500 advertised')
  await expect(cards.nth(4)).toContainText('No records yet')
  await expect(cards.nth(1).getByRole('img', { name: '7 on time, 2 late, 1 in part, 2 nothing' })).toBeVisible()
  await page.getByRole('button', { name: 'Anyone, both areas, any cost' }).click()
  const sheet = page.getByRole('dialog', { name: 'Find a PG that fits' })
  await sheet.getByRole('radio', { name: 'Shortest walk' }).check()
  await sheet.getByRole('button', { name: 'Show 5 PGs' }).click()
  await expect(cards.nth(0)).toContainText('Test PG 3')
})

test('a PG page explains its rating, and shows single cases on request', async ({ page }) => {
  await openPg(page, 'Test PG 1')
  await expect(page.getByRole('heading', { level: 2, name: '9 of 12 got all of it back' })).toBeVisible()
  await expect(page.getByText('Deposit rating 3.6 out of 5')).toBeVisible()
  await expect(page.getByText('Advertised as ₹7,000. This is the average that 5 students really paid.')).toBeVisible()
  await page.getByRole('button', { name: 'See all 12 deposits' }).click()
  const sheet = page.getByRole('dialog', { name: 'What happened to the deposits' })
  await expect(sheet.locator('tbody tr')).toHaveCount(12)
  // Everything that has to stand beside a rating.
  for (const text of ['worked out from 12 checked cases', '7 on time', 'were saved here from the first month', 'Last updated on 1', 'Across all PGs of Test Operator A, 14 of 17 got it all back.']) await expect(sheet.getByText(text)).toBeVisible()
  await expect(sheet.getByRole('link', { name: 'How we work this out' })).toHaveAttribute('href', '/how')
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Test Operator A', exact: true }).click()
  await expect(page.getByText('14 of 17 got it all back, across all their PGs.')).toBeVisible()
  await openPg(page, 'Test PG 3')
  await expect(page.getByText('No rating yet. It needs 5 cases.')).toBeVisible()
  await expect(page.getByRole('button', { name: /See all/ })).toHaveCount(0)
})

test('readers vote once, report, and ask', async ({ page }) => {
  await openPg(page, 'Test PG 2')
  const first = page.locator('#reviews li').filter({ hasText: 'Test review 2' })
  await first.getByRole('button', { name: 'Helpful (0)' }).click()
  await expect(page).toHaveURL(/\/signin\?next=/)
  await newStudent(page)
  await openPg(page, 'Test PG 2')
  await first.getByRole('button', { name: 'Helpful (0)' }).click()
  await expect(first.getByRole('button', { name: 'Helpful (1)' })).toHaveAttribute('aria-pressed', 'true')
  await first.getByRole('button', { name: 'Helpful (1)' }).click()
  await expect(first.getByRole('button', { name: 'Helpful (0)' })).toBeVisible()
  await first.getByRole('button', { name: 'Report' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('What is wrong with it?').fill('Test report: it names a person')
  await sheet.getByRole('button', { name: 'Send the report' }).click()
  await expect(sheet.getByText('Thank you. A person will read it and decide.')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Ask a question' }).click()
  await expect(page.getByText('Type your question first.')).toBeVisible()
  await page.getByLabel('Your question').fill('Test question: when does the gate close?')
  await page.getByRole('button', { name: 'Send the question' }).click()
  await expect(page.getByText('Sent. Students who lived here can see it now.', { exact: false })).toBeVisible()
})

test('someone without a record writes a review from start to end', async ({ page }) => {
  await newStudent(page)
  await openPg(page, 'Test PG 5')
  await page.getByRole('link', { name: 'Write a review' }).first().click()
  await page.getByRole('button', { name: 'Save and go on' }).click()
  await expect(page.getByRole('alert')).toContainText('Choose the day you moved in')
  await page.getByLabel('Moved in').fill(daysAgo(200))
  await page.getByRole('radio', { name: 'I still live there' }).check()
  await page.getByLabel('Deposit you paid, in rupees').fill('14000')
  await page.getByRole('button', { name: 'Save and go on' }).click()

  await page.getByRole('button', { name: 'Send for checking' }).click()
  const needed = page.getByRole('alert')
  await expect(needed).toContainText('A paper with your name and the PG’s name')
  await expect(needed).toContainText('A score for Food, Cleanliness, Wi-Fi and power, Owner and staff, Safety')
  await needed.getByRole('link', { name: /^A score for/ }).click()
  await expect(page.getByRole('radiogroup', { name: 'Food' }).getByRole('radio', { name: '1 out of 5' })).toBeFocused()

  // The files, through the API: the upload itself has its own tests.
  const [stay] = (await request(page, 'GET', '/stays')).stays
  await addFile(page, stay.id, { type: 'agreement' })
  for (const [i, month] of [daysAgo(60), daysAgo(120)].entries()) {
    const file = await addFile(page, stay.id, { type: 'rent_payment' }, Buffer.concat([PIXEL, Buffer.from(stay.id + i)]))
    await request(page, 'PUT', `/stays/${stay.id}/rent/${month.slice(0, 7)}`, { rent: 700000, method: 'upi', file: file.id })
  }
  for (const [i, name] of ['Food', 'Cleanliness', 'Wi-Fi and power', 'Owner and staff', 'Safety'].entries()) {
    await page.getByRole('radiogroup', { name }).getByRole('radio', { name: `${[3, 4, 4, 4, 5][i]} out of 5` }).check()
  }
  await page.getByLabel('What should the next student know?').fill(words.text)
  // What they typed survives a reload.
  await page.reload()
  await expect(page.getByLabel('What should the next student know?')).toHaveValue(words.text)
  await expect(page.getByRole('complementary')).toContainText('4.0')
  await page.getByRole('button', { name: 'Send for checking' }).click()
  await expect(page.getByText('Your review is waiting for a check.')).toBeVisible()

  await page.getByRole('link', { name: 'See my reviews' }).click()
  await expect(page.getByText('Waiting for a check')).toBeVisible()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Your review of Test PG 5 is deleted')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Waiting for a check')).toBeVisible()
})

test('a checker publishes a review, and a student with a proven stay answers a question', async ({ page, browser }) => {
  await newStudent(page)
  await review(page, { pg: 'Test PG 3' })
  const admin = await (await browser.newContext()).newPage()
  const stay = await openCheck(admin, 'stay', { pg: 'Test PG 3' })
  const api = `/staff/check${stay.replace('/staff', '')}`
  const { files, payments } = await request(admin, 'GET', api)
  await request(admin, 'PUT', api, { decision: 'proven', papers: [files.find((f) => f.type === 'agreement').id], months: payments.map((p) => p.month), receipts: [], payees: [{ name: payments[0].payee, onDocument: true }], reason: '' })
  await admin.goto('/staff')
  await admin.getByRole('link', { name: /^Review, 4.0 out of 5.*Test PG 3,/ }).click()
  await admin.getByRole('radio', { name: 'Publish it', exact: true }).check()
  await admin.getByLabel('Reason').fill('The proof is right and it names nobody.')
  await admin.getByRole('button', { name: 'Save decision' }).click()
  await expect(admin.getByText('This review passed.')).toBeVisible()
  await openPg(admin, 'Test PG 3')
  await expect(admin.getByText(words.text)).toBeVisible()
  await expect(admin.locator('main')).not.toContainText('Test Student')

  await signIn(admin, 'student4242')
  await openPg(admin, 'Test PG 3')
  await admin.getByRole('button', { name: 'Ask a question' }).click()
  await admin.getByLabel('Your question').fill('Test question: is the food spicy?')
  await admin.getByRole('button', { name: 'Send the question' }).click()
  await expect(admin.getByText('Sent.', { exact: false })).toBeVisible()
  await page.goto('/me/reviews')
  await page.getByRole('listitem').filter({ hasText: 'is the food spicy?' }).getByLabel('Your answer').fill('Test answer: only on Sundays.')
  await page.getByRole('button', { name: 'Post my answer' }).click()
  await expect(page.getByText('A checker reads it first. Then everyone can see it.')).toBeVisible()
  await openPg(admin, 'Test PG 3')
  await expect(admin.getByText('Test answer: only on Sundays.')).toHaveCount(0)
  await signIn(admin, 'admin', { staff: true })
  await admin.goto('/staff')
  await admin.getByRole('link', { name: /^Student’s answer to a question.*Test PG 3,/ }).click()
  await admin.getByRole('radio', { name: 'Publish it', exact: true }).check()
  await admin.getByLabel('Reason').fill('It names nobody at all.')
  await admin.getByRole('button', { name: 'Save decision' }).click()
  await expect(admin.getByText('These words are public.')).toBeVisible()
  await openPg(admin, 'Test PG 3')
  await expect(admin.getByText('One student who lived there has answered.')).toBeVisible()
  await admin.getByRole('button', { name: 'Read the answer: Test question: is the food spicy?' }).click()
  await expect(admin.getByText('Test answer: only on Sundays.')).toBeVisible()
  await admin.context().close()
})

test('an owner replies to a review, and everyone reads it once a checker has', async ({ page, browser }) => {
  await newOwner(page, 'Test PG 2')
  await page.goto('/owner')
  await expect(page.getByText('5 of 5 students got all of it back.')).toBeVisible()
  const row = page.getByRole('listitem').filter({ hasText: 'Test review 1 for Test PG 2' })
  await expect(row).not.toContainText('Test Hidden')
  await row.getByLabel('Your reply, shown under the review').fill('Test reply: we fixed the Wi-Fi.')
  await row.getByRole('button', { name: 'Post reply' }).click()
  await expect(page.getByText('A checker reads it first. Then everyone can see it.')).toBeVisible()
  const reader = await (await browser.newContext()).newPage()
  await openPg(reader, 'Test PG 2')
  await expect(reader.getByText('Test reply: we fixed the Wi-Fi.')).toHaveCount(0)
  await signIn(reader, 'reviewer2', { staff: true })
  await reader.goto('/staff')
  await reader.getByRole('link', { name: /^Owner’s reply to a review.*Test PG 2,/ }).click()
  await reader.getByRole('button', { name: 'No, I have no link to it' }).click()
  await reader.getByRole('radio', { name: 'Publish it', exact: true }).check()
  await reader.getByLabel('Reason').fill('It names nobody at all.')
  await reader.getByRole('button', { name: 'Save decision' }).click()
  await expect(reader.getByText('These words are public.')).toBeVisible()
  await openPg(reader, 'Test PG 2')
  await expect(reader.getByText('Test reply: we fixed the Wi-Fi.')).toBeVisible()
  await reader.context().close()
})

test('a review can be written, and checked, with a keyboard alone', async ({ page, browser }) => {
  await newStudent(page)
  await provable(page, { pg: 'Test PG 5', left: 0 })
  await openPg(page, 'Test PG 5')
  const press = async (p, ...keys) => { for (const key of keys) await p.keyboard.press(key) }
  const focused = (p) => p.evaluate(() => (document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent).trim())
  // From the page to a control, with Tab only.
  const tabTo = async (p, name) => { for (let i = 0; i < 80; i++) { if ((await focused(p)).startsWith(name)) return; await press(p, 'Tab') } throw new Error(`Tab never reached "${name}"`) }
  await tabTo(page, 'Write a review')
  await press(page, 'Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Review Test PG 5' })).toBeVisible()
  for (const [i, name] of ['Food', 'Cleanliness', 'Wi-Fi and power', 'Owner and staff', 'Safety'].entries()) {
    await tabTo(page, '1 out of 5')
    // Arrow keys move and choose, as in every group of radio buttons.
    await press(page, 'ArrowRight', 'ArrowRight', ...(i ? ['ArrowRight'] : []))
    await expect(page.getByRole('radiogroup', { name }).getByRole('radio', { name: i ? '4 out of 5' : '3 out of 5' })).toBeChecked()
    await press(page, 'Tab')
  }
  await expect(page.getByLabel('What should the next student know?')).toBeFocused()
  await page.keyboard.type('Test words, written with a keyboard alone.')
  await tabTo(page, 'Send for checking')
  await press(page, 'Enter')
  await expect(page.getByText('Your review is waiting for a check.')).toBeVisible()

  const checker = await (await browser.newContext()).newPage()
  await signIn(checker, 'reviewer', { staff: true })
  await checker.goto('/staff')
  // Eighty presses of Tab are faster than a list that is still loading.
  await expect(checker.getByRole('link', { name: /^Review, 3.8 out of 5.*Test PG 5,/ })).toBeVisible()
  await tabTo(checker, 'Review, 3.8 out of 5Test PG 5')
  await press(checker, 'Enter')
  await expect(checker.getByRole('button', { name: 'No, I have no link to it' })).toBeVisible()
  await tabTo(checker, 'No, I have no link to it')
  await press(checker, 'Enter')
  await expect(checker.getByText('Test words, written with a keyboard alone.')).toBeVisible()
  await tabTo(checker, 'Check the stay')
  await press(checker, 'Enter')
  await expect(checker.getByRole('heading', { level: 1, name: 'Proof of a stay, Test PG 5' })).toBeVisible()
  await tabTo(checker, 'Open the file: Rent agreement')
  await press(checker, 'Enter')
  await expect(checker.getByRole('img', { name: 'Rent agreement' })).toBeVisible()
  await checker.context().close()
})

test('the draft of a review belongs to one person, also in the same tab', async ({ page }) => {
  const text = page.getByLabel('What should the next student know?')
  const path = `/pgs/${await pgNamed(page, 'Test PG 4')}/review`
  await newStudent(page)
  await addStay(page, { pg: 'Test PG 4', movedIn: daysAgo(90) })
  await page.goto(path)
  await text.fill('Test words of the first person')
  await signIn(page, otherStudent())
  await addStay(page, { pg: 'Test PG 4', movedIn: daysAgo(90) })
  await page.goto(path)
  await expect(text).toHaveValue('')
  await newStudent(page)
  await page.goto(path)
  await expect(text).toHaveValue('Test words of the first person')
})

test('a stay that was saved only half is finished with the next press, and "I have left" stays true', async ({ page }) => {
  await newStudent(page)
  await page.goto(`/pgs/${await pgNamed(page, 'Test PG 4')}/review`)
  await page.getByLabel('Moved in').fill(daysAgo(200))
  await page.getByRole('radio', { name: 'I have left' }).check()
  await page.getByLabel('Moved out').fill(daysAgo(20))
  await page.getByLabel('Deposit you paid, in rupees').fill('14000')
  const next = page.getByRole('button', { name: 'Save and go on' })
  for (const address of ['**/api/stays/*', '**/moved-out']) {
    await page.route(address, (r) => r.fulfill({ status: 500, json: { error: { code: 'server' } } }), { times: 1 })
    await next.click()
    await expect(page.getByRole('alert')).toHaveText('Your stay was not saved. Try again.')
    await expect(page.getByLabel('Moved out')).toHaveValue(daysAgo(20))
  }
  // What they change in between counts too.
  await page.getByLabel('Moved in').fill(daysAgo(199))
  await next.click()
  await expect(page.getByLabel('What should the next student know?')).toBeVisible()
  const { stays } = await request(page, 'GET', '/stays')
  expect(stays.map((s) => [s.movedIn, s.deposit, s.finished, s.case.movedOutOn])).toEqual([[daysAgo(199), 1400000, true, daysAgo(20)]])
})

test('one owner stays on the page when a later refresh fails', async ({ page }) => {
  const { pg } = await request(page, 'GET', `/pgs/${await pgNamed(page, 'Test PG 1')}`)
  await page.clock.install()
  await page.goto(`/owners/${pg.operator.id}`)
  await expect(page.getByRole('heading', { name: 'Their PGs' })).toBeVisible()
  await refreshFails(page, '**/api/operators/*')
  await expect(page.getByRole('heading', { name: 'Their PGs' })).toBeVisible()
})

test('how it works says nothing about ratings before it knows', async ({ page }) => {
  let answer
  await page.route('**/api/me', async (r) => { await new Promise((go) => { answer = go }); await r.continue() })
  await page.goto('/how')
  await expect(page.getByRole('heading', { level: 1, name: 'How it works' })).toBeVisible()
  await expect(page.getByText('Ratings and reviews are not switched on yet', { exact: false })).toHaveCount(0)
  answer()
})

test('whoever runs a PG reads why they cannot review it', async ({ page }) => {
  await newOwner(page, 'Test PG 3')
  await page.goto(`/pgs/${await pgNamed(page, 'Test PG 3')}/review`)
  await page.getByLabel('Moved in').fill(daysAgo(200))
  await page.getByRole('radio', { name: 'I still live there' }).check()
  await page.getByLabel('Deposit you paid, in rupees').fill('14000')
  await page.getByRole('button', { name: 'Save and go on' }).click()
  await expect(page.getByRole('alert')).toHaveText('This account has claimed this PG, so it cannot also be its student.')
})

test('a screenshot that is added on the review page changes nothing else of a saved month', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { pg: 'Test PG 5', movedIn: daysAgo(120) })
  const [older, newer] = [monthsAgo(2), monthsAgo(1)]
  const saved = { rent: 700000, electricity: 62000, other: 23000, method: 'bank', payee: 'test account', paidOn: daysAgo(40), transactionId: `TEST${stay.slice(-10).toUpperCase()}` }
  await request(page, 'PUT', `/stays/${stay}/rent/${newer}`, { rent: 100000, method: 'upi', payee: 'other@upi' })
  await request(page, 'PUT', `/stays/${stay}/rent/${older}`, saved)
  const monthOf = async () => (await request(page, 'GET', `/stays/${stay}`)).stay.payments.find((p) => p.month === older)
  await page.goto(`/pgs/${await pgNamed(page, 'Test PG 5')}/review`)
  await page.getByLabel('Month', { exact: true }).selectOption(older)
  await page.getByRole('button', { name: 'Add this month' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByLabel(/ rent in rupees$/)).toHaveValue('7,850')
  await sheet.locator('input[type=file]').setInputFiles({ name: 'slip.png', mimeType: 'image/png', buffer: PIXEL })
  await page.getByRole('button', { name: 'Nothing to cover, save it' }).click()
  await expect(sheet.getByRole('button', { name: 'Screenshot added' })).toBeVisible()
  await sheet.getByRole('button', { name: /^Save .+ rent$/ }).click()
  await expect(page.getByText(/is saved$/)).toBeVisible()
  // The sheet does not open again for the next month.
  await expect(sheet).toHaveCount(0)
  expect(await monthOf()).toMatchObject({ ...saved, file: expect.any(String) })
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Undone. It is back as it was.')).toBeVisible()
  const back = await monthOf()
  expect(back).toMatchObject(saved)
  expect(back.file).toBeUndefined()
})
