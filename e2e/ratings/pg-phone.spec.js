import { expect, test } from '@playwright/test'
import { accessible, newStudent, pgNamed } from '../helpers.js'

// One PG on a phone, with records. See design/light/pg-phone.
const PGS = ['Test PG 1', 'Test PG 2', 'Test PG 3', 'Test PG 4', 'Test PG 5']
const open = async (page, name = 'Test PG 1', hash = '') => {
  await page.goto(`/pgs/${await pgNamed(page, name)}${hash}`)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.locator('#rules')).toBeVisible()
  await expect(page.locator('.glass')).toBeVisible()
}
const lights = (page) => page.getByRole('slider', { name: 'One student after another' })
const deposits = (page) => page.getByRole('button', { name: 'See all 12 deposits' })

// [name of its button, name of its sheet]
const SHEETS = [
  ['See all 12 deposits', 'What happened to the deposits'],
  ['See what is in it', 'What is in ₹7,850 a month'],
  ['Read all 4 reviews', 'What is it like to live there?'],
  [/^See all \d+ rules and facilities$/, 'Rules and facilities'],
  ['Questions, 1 answered', 'Questions'],
]

for (const [width, height] of [[390, 700], [360, 640], [412, 780], [320, 640]]) {
  test.describe(`at ${width} x ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true })

    test('the sky holds only the name, the answer and the lights, and the first line of the white sheet is in view', async ({ page }) => {
      for (const name of PGS) {
        await open(page, name)
        const seen = await page.evaluate(() => {
          const box = (el) => { const { top, bottom } = el.getBoundingClientRect(); return { top, bottom } }
          const [words, glass, sheet, bar] = ['.pg-words', '.pg-sky .glass', '.pg-sheet', '.stick'].map((q) => box(document.querySelector(q)))
          const line = box(document.querySelector('.pg-sheet').querySelector('.counts li, p, .pg-quick li'))
          return { said: document.querySelector('.pg-words').innerText.replace(/\s+/g, ' ').trim(), texts: document.querySelectorAll('.pg-sky :is(p, h1, h2, h3, span)').length, words, glass, sheet, line, bar }
        })
        expect([name, seen.said.startsWith(name), seen.texts]).toEqual([name, true, 2])
        expect(seen.glass.top - seen.words.bottom, name).toBeGreaterThanOrEqual(27)
        expect(seen.glass.bottom - seen.glass.top, name).toBeGreaterThanOrEqual(119)
        expect(seen.sheet.top - seen.glass.bottom, name).toBeGreaterThanOrEqual(35)
        expect(seen.line.bottom, name).toBeLessThan(seen.bar.top)
        expect(Math.round(seen.bar.bottom), name).toBe(height)
      }
    })

    test('touching a pane tells its student on the white sheet, and moves nothing', async ({ page }) => {
      for (const name of PGS) {
        await open(page, name)
        const panes = page.locator('.panes')
        if (!(await panes.count())) continue
        const places = () => page.evaluate(() => [...document.querySelectorAll('.pg-sky .glass, .pg-words, .pg-sheet, .pg-sheet > *, .counts li, .pg-page > *, .stick > *')]
          .map((el) => { const { x, y, width: w, height: h } = el.getBoundingClientRect(); return [el.className || el.tagName, ...[x, y, w, h].map(Math.round)] }))
        const before = await places()
        const box = await panes.boundingBox()
        for (const at of [0.01, 0.5, 0.99]) {
          await page.touchscreen.tap(box.x + box.width * at, box.y + 30)
          const told = page.locator('.pg-told')
          await expect(told).toContainText(/came back|back after|back by|got/)
          expect([name, at, ...await places()]).toEqual([name, at, ...before])
          const line = await told.boundingBox()
          expect([name, line.x >= 20, line.x + line.width <= width - 20, line.y + line.height < height - 82]).toEqual([name, true, true, true])
        }
        await page.touchscreen.tap(width / 2, 150)
        await expect(page.locator('.pg-told')).toHaveCount(0)
      }
    })

    test('nothing that can be pressed is smaller than 44 px, and only one main button leads', async ({ page }) => {
      await open(page)
      expect(await page.locator('main .btn:visible').count()).toBe(1)
      const small = await page.evaluate(async () => {
        const out = []
        for (const el of document.querySelectorAll('main :is(a, button)')) {
          if (el.closest('dialog') || !el.getClientRects().length) continue
          el.scrollIntoView({ block: 'center' })
          await new Promise((r) => setTimeout(r, 30))
          const { x, y, width: w, height: h } = el.getBoundingClientRect()
          // What really answers around it, also where the area is larger than the words.
          const mine = (dx, dy) => { const at = document.elementFromPoint(x + w / 2 + dx, y + h / 2 + dy); return !!at && (at === el || el.contains(at)) }
          if (!mine(0, -21) || !mine(0, 21) || !mine(-21, 0) || !mine(21, 0)) out.push([el.ariaLabel || el.textContent, Math.round(w), Math.round(h)])
        }
        return out
      })
      expect(small).toEqual([])
    })
  })
}

test.describe('at 390 x 700', () => {
  test.use({ viewport: { width: 390, height: 700 } })

  test('every sheet opens from its one button, is accessible, closes, and gives the focus back', async ({ page }) => {
    await open(page)
    for (const [button, title] of SHEETS) {
      const opener = page.getByRole('button', { name: button })
      await opener.click()
      const sheet = page.getByRole('dialog', { name: title, exact: true })
      await expect(sheet).toBeVisible()
      await expect.poll(async () => { const box = await sheet.boundingBox(); return Math.round(box.y + box.height) }).toBe(700)
      expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      await accessible(page, { resize: false })
      if (button === 'Read all 4 reviews') await sheet.getByRole('button', { name: 'Close' }).click()
      else await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await expect(opener).toBeFocused()
    }
  })

  test('the sheet of the deposits has one row for each, the rating, how it is worked out, and where the cases come from', async ({ page }) => {
    await open(page)
    await deposits(page).click()
    const sheet = page.getByRole('dialog')
    const rows = sheet.locator('.pg-deposits li')
    await expect(rows).toHaveCount(12)
    await expect(rows.first()).toHaveText('₹14,000 back after 20 daysPaid ₹14,000, left in 2026')
    await expect(rows.nth(9)).toHaveText('₹7,000 of ₹14,000 came backLeft in 2026')
    await expect(rows.last()).toHaveText('None of ₹14,000 came backLeft in 2026')
    for (const text of ['worked out from 12 checked cases', '7 on time', 'All of it, by the due date', 'were saved here from the first month', 'Last updated on 1', 'Across all PGs of Test Operator A, 14 of 17 got it all back.']) await expect(sheet.getByText(text)).toBeVisible()
    await expect(sheet.getByRole('link', { name: 'How we work this out' })).toHaveAttribute('href', '/how')
    await expect(sheet.getByRole('link', { name: 'See all PGs of Test Operator A' })).toHaveAttribute('href', /\/owners\//)
  })

  test('below 5 cases it shows counts, and never a single student', async ({ page }) => {
    await open(page, 'Test PG 3')
    await expect(page.getByRole('heading', { level: 2, name: '3 of 4 got all of it back' })).toBeVisible()
    await expect(page.locator('.counts li')).toHaveText(['3 on time', '0 late', '0 in part', '1 nothing'])
    await expect(lights(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'About these numbers' }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toContainText('No rating yet. It needs 5 cases.')
    await expect(sheet.locator('.pg-deposits')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await open(page, 'Test PG 4')
    await expect(page.getByRole('heading', { level: 2, name: 'Not enough records yet' })).toBeVisible()
    await expect(page.getByText('We show numbers once 3 students have told us how it went.')).toBeVisible()
    await expect(page.locator('.counts')).toHaveCount(0)
  })

  test('the reviews sheet keeps the five scores, votes, reports, and the way to write one', async ({ page }) => {
    await newStudent(page)
    await open(page)
    await expect(page.locator('#reviews')).toContainText('Test review')
    await page.getByRole('button', { name: 'Read all 4 reviews' }).click()
    const sheet = page.getByRole('dialog', { name: 'What is it like to live there?' })
    await expect(sheet.locator('.pg-parts li')).toHaveText([/Food$/, /Cleanliness$/, /Wi-Fi, power$/, /Owner, staff$/, /Safety$/])
    await expect(sheet.locator('.voices > li')).toHaveCount(4)
    await expect(sheet.locator('.voices > li').first()).toContainText(/\d\.\d of 5 Stayed/)
    await expect(sheet.getByRole('link', { name: 'Write a review' })).toHaveAttribute('href', /\/review$/)
    const report = sheet.getByRole('button', { name: 'Report' }).first()
    await report.click()
    await expect(page.getByRole('dialog', { name: 'Report this review' })).toBeVisible()
    // Escape closes only the sheet on top.
    await page.keyboard.press('Escape')
    await expect(sheet).toBeVisible()
    await expect(report).toBeFocused()
  })

  test('a question can be read and asked from its row', async ({ page }) => {
    await newStudent(page)
    await open(page)
    await page.getByRole('button', { name: 'Questions, 1 answered' }).click()
    const sheet = page.getByRole('dialog', { name: 'Questions', exact: true })
    await sheet.getByRole('button', { name: /^Read the answer/ }).click()
    await expect(sheet.getByRole('button', { name: /^Hide/ })).toHaveAttribute('aria-expanded', 'true')
    await sheet.getByRole('button', { name: 'Ask a question' }).click()
    await expect(page.getByRole('dialog', { name: 'Ask someone who lived there' }).getByLabel('Your question')).toBeFocused()
  })

  test('an address with a section leads there, sign-in is sent back to it, and the first screen can be reached by keyboard', async ({ page }) => {
    for (const id of ['cost', 'reviews', 'rules', 'questions']) {
      await open(page, 'Test PG 1', `#${id}`)
      await expect(page.locator(`#${id}`)).toBeFocused()
      const first = page.locator(`#${id}`).locator('h2, li').first()
      await expect.poll(async () => { const { y } = await first.boundingBox(); return y >= 8 && y < 420 }).toBe(true)
    }
    // A visitor who wants to ask or to vote comes back to the same section.
    const back = async (part) => `/signin?next=${encodeURIComponent(`/pgs/${await pgNamed(page, 'Test PG 1')}#${part}`)}`
    await page.getByRole('button', { name: 'Questions, 1 answered' }).click()
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Sign in to ask' })).toHaveAttribute('href', await back('questions'))
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Read all 4 reviews' }).click()
    await page.getByRole('dialog').getByRole('button', { name: /^Helpful/ }).first().click()
    await expect(page).toHaveURL(await back('reviews'))
    await open(page)
    await page.locator('#main').focus()
    await page.keyboard.press('Tab')
    await expect(page.locator('main').getByRole('link', { name: 'All PGs' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Share' })).toBeFocused()
    await page.keyboard.press('Tab')
    // The first pane is told as soon as the row is reached.
    await expect(lights(page)).toBeFocused()
    await expect(page.locator('.pg-told')).toContainText('₹14,000 back after 20 days')
    await lights(page).press('End')
    await expect(lights(page)).toHaveAttribute('aria-valuetext', 'None of ₹14,000 came back. This student left in 2026')
    await expect(page.locator('.pg-told')).toContainText('None of ₹14,000 came back')
  })

  test('without internet the counts of the last list are there, and their sheet opens', async ({ page }) => {
    await page.goto('/pgs')
    await expect(page.getByRole('link', { name: /Test PG 1/ }).first()).toBeVisible()
    const id = await pgNamed(page, 'Test PG 1')
    await page.route('**/api/**', (r) => r.abort())
    await page.goto(`/pgs/${id}`)
    await expect(page.locator('.pg-sheet > p').first()).toHaveText(/^You are offline\. We saved this on \d+ \w+\.$/)
    await page.getByRole('button', { name: 'About these numbers' }).click({ timeout: 10_000 })
    await expect(page.getByRole('dialog', { name: 'What happened to the deposits' })).toContainText('worked out from 12 checked cases')
    await expect(page.getByRole('dialog')).not.toContainText('Invalid')
  })

  test('text at 200% runs into nothing, and the main button stays in reach', async ({ page }) => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
    for (const name of ['Test PG 1', 'Test PG 4', 'Test PG 5']) {
      await open(page, name)
      const got = await page.evaluate(() => {
        const texts = [...document.querySelectorAll('main :is(h1, h2, h3, p, dt, dd, b, a, button)')]
          .filter((el) => el.getClientRects().length && !el.closest('dialog, .stick, [aria-hidden=true]') && el.textContent.trim() && !el.querySelector('h1, h2, h3, p, dt, dd, b, a, button'))
          .map((el) => { const range = document.createRange(); range.selectNodeContents(el); return [el.textContent.slice(0, 24), range.getBoundingClientRect()] })
        const hits = texts.flatMap(([a, q], i) => texts.slice(i + 1).filter(([, r]) => Math.min(q.right, r.right) - Math.max(q.left, r.left) > 3 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 6).map(([b]) => `${a} x ${b}`))
        const bar = document.querySelector('.stick .btn').getBoundingClientRect()
        return { sideways: document.documentElement.scrollWidth - innerWidth, hits, button: bar.bottom <= innerHeight && bar.right <= innerWidth }
      })
      expect([name, got]).toEqual([name, { sideways: 0, hits: [], button: true }])
    }
  })
})
