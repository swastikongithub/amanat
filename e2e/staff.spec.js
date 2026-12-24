import { expect, test } from '@playwright/test'
import { signIn } from './helpers.js'

const HEAD = 'name,operator,area,address,type,advertised_rent,rent_date,public_phone,google_place_id,source_url,checked_on,status'
const upload = (page, rows) => page.locator('input[type=file]').setInputFiles({ name: 'pgs.csv', mimeType: 'text/csv', buffer: Buffer.from([HEAD, ...rows].join('\n')) })
const row = (name, { area = 'Law Gate', address = 'Import Street 1', rent = '7000' } = {}) => `${name},,${area},${address},boys,${rent},2026-12-01,,,https://pg.example.test,2026-12-20,hidden`

test('a student and a visitor see no staff list', async ({ page }) => {
  await page.goto('/staff/pgs')
  await expect(page.getByText('This page is for staff.')).toBeVisible()
  await signIn(page, 'student1')
  await page.reload()
  await expect(page.getByText('This page is for staff.')).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
})

test('a bad file shows every problem and imports nothing', async ({ page }) => {
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/pgs')
  await upload(page, [row('Test Import Good'), row('Test Import 2', { area: '' }), row('Test Import 3', { rent: 'seven thousand' })])
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Nothing was imported. Fix 2 problems in pgs.csv and try again.')
  await expect(alert).toContainText('Row 3: the area is missing')
  await expect(alert).toContainText('Row 4: the rent is “seven thousand”, not a number')
  await expect(page.getByRole('button', { name: 'Test Import Good' })).toHaveCount(0)
})

test('a good file is added, and a look-alike asks first', async ({ page }) => {
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/pgs')
  await upload(page, [row('Test Import Twin')])
  await expect(page.getByText('1 PG was added.')).toBeVisible()
  await upload(page, [row('Test Import Twin', { address: 'Import Street 2' })])
  const sheet = page.getByRole('dialog')
  await expect(sheet).toContainText('Row 2: Test Import Twin looks like Test Import Twin, Law Gate (Import Street 1)')
  await sheet.getByRole('button', { name: 'They are different, add all' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Test Import Twin' })).toHaveCount(2)
})

test('an admin edits a PG and changes its status', async ({ page }) => {
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/pgs')
  await upload(page, [row('Test Import Edit', { address: 'Edit Street' })])
  await page.getByRole('button', { name: 'Test Import Edit' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Advertised rent in rupees').fill('7..5')
  await sheet.getByRole('button', { name: 'Save this PG' }).click()
  await expect(sheet.getByRole('alert')).toContainText('Type the rent as a number, such as 7000.')
  await sheet.getByLabel('Advertised rent in rupees').fill('7250')
  await sheet.getByLabel('Where does this come from?').fill('Visited in person')
  await sheet.getByRole('button', { name: 'Save this PG' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('row', { name: /Test Import Edit/ })).toContainText('₹7,250')
  // The next change needs its own source. Closing without saving keeps what was typed.
  await page.getByRole('button', { name: 'Test Import Edit' }).click()
  await expect(sheet.getByLabel('Where does this come from?')).toHaveValue('')
  await sheet.getByLabel('Where does this come from?').fill('Called the PG')
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await page.getByRole('button', { name: 'Test Import Edit' }).click()
  await expect(sheet.getByLabel('Where does this come from?')).toHaveValue('Called the PG')
  await page.keyboard.press('Escape')
  await page.getByLabel('Status of Test Import Edit').selectOption('Needs checking')
  await expect(page.getByText('Test Import Edit is now “Needs checking”.')).toBeAttached()
  await page.reload()
  await expect(page.getByLabel('Status of Test Import Edit')).toHaveValue('needs_checking')
  await page.getByLabel('Status of Test Import Edit').selectOption('Hidden')
  await expect(page.getByText('Test Import Edit is now “Hidden”.')).toBeAttached()
})

test('Escape closes the sheet and returns to the button that opened it', async ({ page }) => {
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/pgs')
  const open = page.getByRole('button', { name: 'Test PG 1', exact: true })
  await open.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(open).toBeFocused()
})
