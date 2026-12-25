import { expect, test } from '@playwright/test'
import { PIXEL, addFile, addStay, daysAgo, leave, monthLong, monthsAgo, newStudent, pgNamed, request, says } from './helpers.js'

const [thisMonth, lastMonth] = [monthsAgo(0), monthsAgo(1)]
const save = (page, stay, month, body) => request(page, 'PUT', `/stays/${stay}/rent/${month}`, { rent: 700000, method: 'upi', ...body })

test('this month is saved from My deposit, with the same split as last month', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(141), photos: true })
  const before = [1, 2, 3, 4, 5].filter((n) => monthsAgo(n) >= daysAgo(141).slice(0, 7))
  for (const n of before) await save(page, stay, monthsAgo(n), { electricity: 62000, other: 23000, payee: 'test@upi' })
  await page.goto('/me')
  await says(page, `They have it. ${before.length} months of rent saved, ${monthLong(thisMonth)} is next.`)
  await page.getByRole('button', { name: `Save ${monthLong(thisMonth)}’s rent` }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('heading', { name: `${monthLong(thisMonth)}’s rent` })).toBeVisible()
  await expect(sheet.getByText(`Same as ${monthLong(lastMonth)}. Tap to change it.`)).toBeVisible()
  await expect(sheet.getByRole('textbox')).toHaveValue('7,850')
  await sheet.locator('input[type=file]').setInputFiles({ name: 'upi.png', mimeType: 'image/png', buffer: PIXEL })
  await page.getByRole('button', { name: 'Nothing to cover, save it' }).click()
  await expect(sheet.getByRole('button', { name: 'Screenshot added' })).toBeVisible()
  // Its words stand still until it is gone, also when the saved month is already on the page behind it.
  await sheet.first().evaluate((el) => { window.said = new Set(); new MutationObserver(() => window.said.add(el.innerText)).observe(el, { subtree: true, childList: true, characterData: true }) })
  await sheet.getByRole('button', { name: `Save ${monthLong(thisMonth)}’s rent` }).click()
  await expect(sheet).toHaveCount(0)
  await says(page, `They have it. ${before.length + 1} months of rent saved.`)
  expect((await page.evaluate(() => [...window.said])).filter((words) => /Change what is different|Add a screenshot/.test(words))).toEqual([])
  const [first] = (await request(page, 'GET', `/stays/${stay}`)).stay.payments
  expect(first).toMatchObject({ month: thisMonth, rent: 700000, electricity: 62000, other: 23000, payee: 'test@upi', paidOn: daysAgo(0), file: expect.any(String) })
})

test('the rent page warns about a missing screenshot, then saves, changes and deletes a month', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: `${lastMonth}-01` })
  await page.goto('/me/rent')
  await expect(page.getByLabel('Rent', { exact: true })).toHaveValue('7,000')
  await page.getByLabel('Electricity').fill('620')
  await expect(page.getByText('₹7,620')).toBeVisible()
  const name = monthLong(thisMonth)
  await page.getByRole('button', { name: `Save ${name}` }).click()
  await expect(page.getByRole('alert')).toContainText('Without it, this month can’t count as proof.')
  await page.getByRole('button', { name: 'Save without it' }).click()
  await expect(page.getByText(`${name} is saved`)).toBeVisible()
  const row = page.getByRole('listitem').filter({ hasText: name })
  await expect(row).toContainText('₹7,620. No proof yet')

  await page.getByRole('button', { name: new RegExp(`^Change ${name}`) }).click()
  await page.getByLabel('Transaction ID').fill('12')
  await page.locator('input[type=file]').setInputFiles({ name: 'upi.png', mimeType: 'image/png', buffer: PIXEL })
  await page.getByRole('button', { name: 'Nothing to cover, save it' }).click()
  await expect(page.getByRole('button', { name: 'Screenshot added' })).toBeVisible()
  await page.getByRole('button', { name: `Save ${name}` }).click()
  await expect(page.getByRole('alert')).toContainText('Copy the transaction ID from your payment.')
  await page.getByLabel('Transaction ID').fill('6123 4567 8901')
  await page.getByRole('button', { name: `Save ${name}` }).click()
  await expect(row).toContainText('UPI screenshot')

  // The same payment cannot prove another month.
  await page.getByRole('button', { name: new RegExp(`^Add it: ${monthLong(lastMonth)}`) }).click()
  await page.getByLabel('Transaction ID').fill('612345678901')
  await page.getByRole('button', { name: `Save ${monthLong(lastMonth)}` }).click()
  await page.getByRole('button', { name: 'Save without it' }).click()
  await expect(page.getByText('This transaction ID is already saved somewhere else.')).toBeVisible()

  await page.getByRole('button', { name: new RegExp(`^Change ${name}`) }).click()
  await page.getByRole('button', { name: 'Delete this month' }).click()
  await expect(page.getByText(`${name} is deleted`)).toBeVisible()
  await expect(row).toContainText('Not saved yet')
})

test('a payment file shows its month on the proof page', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: `${lastMonth}-01` })
  const file = await addFile(page, stay, { type: 'rent_payment' })
  await save(page, stay, lastMonth, { file: file.id })
  await page.goto('/me/proof')
  await expect(page.getByRole('heading', { name: new RegExp(`^Rent payment, ${monthLong(lastMonth)}`) })).toBeVisible()
})

test('rent that was paid on another day is saved with that day', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(141), photos: true })
  await save(page, stay, lastMonth, {})
  await page.goto('/me')
  const button = `Save ${monthLong(thisMonth)}’s rent`
  await page.getByRole('button', { name: button }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('radio', { name: 'Paid today' })).toBeChecked()
  await sheet.getByRole('radio', { name: 'Another day' }).check()
  await sheet.getByRole('button', { name: button }).click()
  await expect(sheet.getByLabel('Paid on')).toHaveAccessibleDescription('Choose the day you paid. It cannot be in the future.')
  await sheet.getByLabel('Paid on').fill(daysAgo(3))
  await sheet.getByRole('button', { name: button }).click()
  await expect(sheet).toHaveCount(0)
  await expect.poll(async () => (await request(page, 'GET', `/stays/${stay}`)).stay.payments[0]).toMatchObject({ month: thisMonth, paidOn: daysAgo(3) })
})

test('without a month to copy, the quick sheet asks how and to whom, and never guesses', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(141), photos: true, depositHow: 'cash' })
  // A month that was saved without an account cannot be copied either.
  await save(page, stay, lastMonth, {})
  await page.goto('/me')
  const button = `Save ${monthLong(thisMonth)}’s rent`
  await page.getByRole('button', { name: button }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByLabel('How you paid')).toHaveValue('upi')
  await sheet.getByLabel('Paid to', { exact: true }).fill('Test@upi')
  await sheet.getByRole('button', { name: button }).click()
  await expect(sheet).toHaveCount(0)
  expect((await request(page, 'GET', `/stays/${stay}`)).stay.payments[0]).toMatchObject({ month: thisMonth, method: 'upi', payee: 'test@upi' })
})

test('nobody is told how they paid their rent before they said it', async ({ page }) => {
  await newStudent(page)
  const { id } = await request(page, 'POST', '/stays', { building: await pgNamed(page, 'Test PG 1'), movedIn: daysAgo(141) })
  await request(page, 'PATCH', `/stays/${id}`, { deposit: 1400000, rent: 700000, step: 5, finished: true })
  for (const area of ['room', 'wall', 'bed', 'desk', 'cupboard']) await addFile(page, id, { type: 'room_photo', area })
  await page.goto('/me')
  const button = `Save ${monthLong(thisMonth)}’s rent`
  await page.getByRole('button', { name: button }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: button }).click()
  await expect(sheet.getByLabel('How you paid')).toHaveAccessibleDescription('Choose how you paid.')
  await sheet.getByLabel('How you paid').selectOption('Bank transfer')
  await sheet.getByLabel('Paid to', { exact: true }).fill('Test Account')
  await sheet.getByRole('button', { name: button }).click()
  await expect(sheet).toHaveCount(0)
  expect((await request(page, 'GET', `/stays/${id}`)).stay.payments[0]).toMatchObject({ month: thisMonth, method: 'bank', payee: 'test account' })
})

test('after moving out no rent is asked for later months, and a later month that is saved stays', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(200) })
  await save(page, stay, thisMonth, {})
  await leave(page, stay, 62)
  await page.goto('/me/rent')
  await expect(page.getByRole('button', { name: new RegExp(`^Change ${monthLong(thisMonth)}`) })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(`^Add it: ${monthLong(lastMonth)}`) })).toHaveCount(0)
})
