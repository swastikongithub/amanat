import { describe, expect, it } from 'vitest'
import { monthsOf, panesAt } from './months.js'

const base = { movedIn: '2026-08-04', finished: true, files: [], payments: [], case: {} }
const paid = (...months) => months.map((month) => ({ month, total: 785000 }))
const stay = (more, c) => ({ ...base, ...more, case: { ...c } })
const fills = (...about) => panesAt(...about).map((p) => p.fill)
const left = { movedOutOn: '2026-12-20', dueOn: '2027-01-19', owed: 1400000, returned: 0 }

describe('the months of a stay', () => {
  it('end with this month while nobody knows the last day', () => {
    expect(monthsOf(stay({ payments: paid('2026-09') }), '2026-10-01')).toEqual([{ month: '2026-08', saved: false }, { month: '2026-09', saved: true }, { month: '2026-10', saved: false }])
  })
  it('go on until the last day, once it is known', () => {
    expect(monthsOf(stay({}, { leaveOn: '2027-01-31' }), '2026-12-25')).toHaveLength(6)
    // Someone who planned to leave and is still there: it goes on.
    expect(monthsOf(stay({}, { leaveOn: '2026-11-30' }), '2026-12-25')).toHaveLength(5)
    expect(monthsOf(stay({}, left), '2027-06-01')).toHaveLength(5)
  })
  it('are never none, also before the first day', () => expect(monthsOf(base, '2026-07-01').map((m) => m.month)).toEqual(['2026-08']))
})

describe('the panes of a deposit', () => {
  it('one pane is one month of rent, and a month that is missing stays dark in its place', () => {
    expect(fills(stay({ payments: paid('2026-08', '2026-10', '2026-11') }), '2026-12-25', 1)).toEqual([1, 0, 1, 1, 0])
  })
  it('the first pane begins to fill, more with every kind of proof, and is never full', () => {
    const files = [{ type: 'agreement' }, ...['room', 'wall', 'bed', 'desk', 'cupboard'].map((area) => ({ type: 'room_photo', area })), { type: 'deposit_receipt' }, { type: 'police_form' }]
    const [none] = fills(base, '2026-08-04', 0)
    const [some] = fills(stay({ files: files.slice(0, 3) }), '2026-08-04', 0)
    const [most] = fills(stay({ files }), '2026-08-04', 0)
    expect(none).toBeGreaterThan(0)
    expect(some).toBeGreaterThan(none)
    expect(most).toBeLessThan(1)
  })
  it('waiting is full and calm, late is dark, and back is full', () => {
    expect([3, 4, 5, 6].map((at) => fills(stay({}, { ...left, returned: at === 6 ? 1400000 : 0 }), '2027-02-01', at))).toEqual([1, 1, 0, 1].map((v) => Array(5).fill(v)))
  })
  it('a part that came back fills every pane to its share', () => {
    const some = stay({}, { ...left, returned: 350000 })
    expect(fills(some, '2027-01-01', 3)).toEqual(Array(5).fill(0.25))
    expect(fills(some, '2027-02-01', 5)).toEqual(Array(5).fill(0.25))
    expect(panesAt(some, '2027-02-01', 5)[0].kind).toBe('part')
  })
  it('no light for money that nobody owes', () => expect(fills(stay({}, { ...left, owed: 0 }), '2027-02-01', 6)).toEqual(Array(5).fill(0)))
  it('looking ahead keeps the number of panes, so that only the light moves', () => {
    const living = stay({ payments: paid('2026-08') }, { leaveOn: '2027-01-31' })
    const ahead = [0, 1, 2, 3, 4, 5, 6].map((at) => fills(living, '2026-12-25', 1, at))
    expect(new Set(ahead.map((f) => f.length))).toEqual(new Set([6]))
    expect([0, 3, 5, 6].map((at) => new Set(ahead[at]))).toEqual([[0], [1], [0], [1]].map((v) => new Set(v)))
  })
  it('a very long stay shares 24 panes', () => {
    const long = stay({ movedIn: '2023-01-01', payments: paid('2023-01', '2023-02') })
    const panes = panesAt(long, '2026-12-25', 1)
    expect(panes).toHaveLength(24)
    expect(panes[0]).toEqual({ kind: 'onTime', fill: 1 })
    expect(panes.at(-1).fill).toBe(0)
  })
})
