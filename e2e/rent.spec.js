import { expect, test } from '@playwright/test'
import { PIXEL, addFile, addStay, daysAgo, monthLong, monthsAgo, newStudent, request } from './helpers.js'

const [thisMonth, lastMonth] = [monthsAgo(0), monthsAgo(1)]
const save = (page, stay, month, body) => request(page, 'PUT', `/stays/${stay}/rent/${month}`, { rent: 700000, method: 'upi', ...body })

test('this month is saved from My deposit, with the same split as last month', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page, { movedIn: daysAgo(141), photos: true })
  for (const n of [1, 2, 3, 4]) if (monthsAgo(n) >= daysAgo(141).slice(0, 7)) await save(page, stay, monthsAgo(n), { electricity: 62000, other: 23000, payee: 'test@upi' })
  await page.goto('/me')
  await expect(page.getByRole('heading', { name: 'Held for 141 days' })).toBeVisible()
  await expect(page.getByText(`Only ${monthLong(thisMonth)}’s rent is left to save.`)).toBeVisible()
  await page.getByRole('button', { name: `Save ${monthLong(thisMonth)}’s rent` }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('heading', { name: `${monthLong(thisMonth)}’s rent` })).toBeVisible()
  await expect(sheet.getByText(`Same as ${monthLong(lastMonth)}. Tap to change it.`)).toBeVisible()
  await expect(sheet.getByRole('textbox')).toHaveValue('7,850')
  await sheet.locator('input[type=file]').setInputFiles({ name: 'upi.png', mimeType: 'image/png', buffer: PIXEL })
  await page.getByRole('button', { name: 'Nothing to cover, save it' }).click()
  await expect(sheet.getByRole('button', { name: 'Screenshot added' })).toBeVisible()
  await sheet.getByRole('button', { name: `Save ${monthLong(thisMonth)}’s rent` }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText(`${monthLong(thisMonth)}’s rent is saved. Nothing else to do this month.`)).toBeVisible()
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
  await page.getByText('Add the payment details').click()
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
  await page.getByText('Add the payment details').click()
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
