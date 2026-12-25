import { expect, test } from '@playwright/test'
import { PIXEL, accessible, addStay, daysAgo, newStudent, pgNamed, signIn } from '../helpers.js'

// Every short job that opens over a page. [name, page, who, how it opens]
const SHEETS = {
  'save the rent': [{ stay: { movedIn: daysAgo(70), photos: true } }, '/me', (page) => page.getByRole('button', { name: /^Save / }).first().click()],
  'cover numbers on a photo': [{ stay: {} }, '/me/proof', (page) => page.locator('input[type=file]').first().setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PIXEL })],
  // On a phone the reviews stand in a sheet of their own, and this one opens over it.
  'report a review': [{}, async (page) => `/pgs/${await pgNamed(page, 'Test PG 1')}`, async (page) => {
    if (page.viewportSize().width < 761) await page.getByRole('button', { name: 'Read all 4 reviews' }).click()
    await page.getByRole('button', { name: 'Report' }).first().click()
  }],
  'edit a PG': [{ staff: 'admin' }, '/staff/pgs', (page) => page.getByRole('button', { name: 'Test PG 1' }).click()],
  'write a message': [{ staff: 'admin' }, '/staff/messages', (page) => page.getByRole('button', { name: /^First request in English/ }).click()],
}

for (const [name, [who, path, show]] of Object.entries(SHEETS)) {
  test(`sheet, ${name}: is accessible, fits a phone, and gives the focus back`, async ({ page }) => {
    if (who.staff) await signIn(page, who.staff, { staff: true })
    if (who.stay) { await newStudent(page); await addStay(page, who.stay) }
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(typeof path === 'string' ? path : await path(page))
      await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0)
      await show(page)
      const sheet = page.getByRole('dialog').last()
      await expect(sheet).toBeVisible()
      const open = await page.getByRole('dialog').count()
      // It slides in, so wait until it stands still.
      await expect.poll(async () => { const box = await sheet.boundingBox(); return [box.x >= 0, box.x + box.width <= width, box.y + box.height <= 845] }).toEqual([true, true, true])
      expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      await page.waitForLoadState('networkidle')
      await accessible(page, { resize: false })
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(open - 1)
      if (name !== 'cover numbers on a photo') expect(await page.evaluate(() => document.activeElement.tagName)).toBe('BUTTON')
    }
  })
}
