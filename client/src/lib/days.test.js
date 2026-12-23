import { expect, it } from 'vitest'
import { addDays, daysBetween, monthsBetween } from './days.js'

it('lists months across a new year, newest first', () => {
  expect(monthsBetween('2026-11-30', '2027-02-01')).toEqual(['2027-02', '2027-01', '2026-12', '2026-11'])
  expect(monthsBetween('2026-12-01', '2026-12-31')).toEqual(['2026-12'])
  expect(monthsBetween('2027-01-05', '2026-12-31')).toEqual([])
})

it('counts days across a leap day', () => {
  expect(addDays('2028-02-28', 2)).toBe('2028-03-01')
  expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
})
