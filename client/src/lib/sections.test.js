import { expect, it, vi } from 'vitest'

vi.hoisted(() => { globalThis.document = { documentElement: {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }) })
const { readingOf } = await import('./sections.js')

const tops = (...all) => all.map((top, i) => [['deposit', 'cost', 'reviews', 'rules', 'questions'][i], top])

it('marks the section that has come up to the top', () => {
  const far = { view: 900, left: 4000 }
  expect(readingOf(tops(0, 812, 1300, 2100, 2500), far)).toBe('deposit')
  expect(readingOf(tops(-700, 112, 600, 1400, 1800), far)).toBe('cost')
  expect(readingOf(tops(-1300, -488, 0, 800, 1200), far)).toBe('reviews')
})

it('keeps the first white section marked on a short page, until the end comes', () => {
  expect(readingOf(tops(-700, 90, 640), { view: 900, left: 250 })).toBe('cost')
  expect(readingOf(tops(-950, -160, 390), { view: 900, left: 0 })).toBe('reviews')
})

it('reaches the last sections one after another at the end of the page', () => {
  expect(readingOf(tops(-2000, -1188, -700, 300, 560), { view: 900, left: 400 })).toBe('reviews')
  expect(readingOf(tops(-2200, -1388, -900, 200, 480), { view: 900, left: 450 })).toBe('rules')
  expect(readingOf(tops(-2700, -1888, -1400, 150, 430), { view: 900, left: 0 })).toBe('questions')
})
