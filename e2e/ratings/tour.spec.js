import { expect, test } from '@playwright/test'

test('the tour says what a light means where PGs have records', async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage()
  await page.goto('/pgs')
  await page.getByRole('button', { name: 'Show me around' }).click()
  await expect(page.getByRole('heading', { name: 'The lights are students' })).toBeVisible()
})
