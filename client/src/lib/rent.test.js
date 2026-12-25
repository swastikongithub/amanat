import { expect, it } from 'vitest'
import { rentMonths } from './rent.js'

const stay = (change) => ({ movedIn: '2026-08-20', payments: [], case: {}, ...change })

it('asks for every month up to today, newest first', () => {
  expect(rentMonths(stay(), '2026-10-03')).toEqual(['2026-10', '2026-09', '2026-08'])
  expect(rentMonths(stay({ movedIn: '2027-01-05' }), '2026-10-03')).toEqual([])
})

it('stops with the month of the last day, and keeps a later month that is saved', () => {
  const left = { case: { movedOutOn: '2026-09-10' } }
  expect(rentMonths(stay(left), '2026-12-25')).toEqual(['2026-09', '2026-08'])
  expect(rentMonths(stay({ ...left, payments: [{ month: '2026-11' }, { month: '2026-09' }] }), '2026-12-25')).toEqual(['2026-11', '2026-09', '2026-08'])
})
