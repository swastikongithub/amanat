import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

export const WIDTHS = [360, 390, 820, 1440]

// Signs in a test user in this browser, through the developer sign-in.
export async function signIn(page, user, { staff } = {}) {
  const res = await page.request.post('/api/auth/dev', {
    headers: { Origin: new URL(test.info().project.use.baseURL).origin },
    data: { user, ...(staff ? { staff } : { adult: true, consent: true }) },
  })
  expect(res.ok()).toBe(true)
}

export async function noSidewaysScroll(page) {
  const { wide, view } = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: window.innerWidth }))
  expect(wide, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(view)
}

// Text that is cut off, or pushed out of its box, at this width.
export async function nothingSpills(page) {
  const spills = await page.evaluate(() => [...document.querySelectorAll('main *, header *, footer *')].filter((el) => {
    if (!el.childNodes.length || el.closest('.scroll-x, .wide-t, .tabs, .posters, .sky, [hidden], .sr-only')) return false
    const box = el.getBoundingClientRect()
    return box.width > 0 && (box.right > window.innerWidth + 1 || box.left < -1)
  }).map((el) => `${el.tagName}.${el.className}: ${el.textContent.slice(0, 40)}`))
  expect(spills).toEqual([])
}

export async function accessible(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
}
