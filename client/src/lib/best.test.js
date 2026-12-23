import { expect, it } from 'vitest'
import { best } from './best.js'

it('marks the one best value', () => {
  expect(best([7, 5, 9])).toBe(1)
  expect(best([4.1, 3.9, undefined], { lowest: false })).toBe(0)
})

it('marks nothing for a tie, or when only one value is known', () => {
  expect(best([5, 5, 9])).toBe(-1)
  expect(best([undefined, 5, null])).toBe(-1)
  expect(best([])).toBe(-1)
})
