import { describe, expect, it } from 'vitest'
import { columnsOf, compareRows, compareScene, knowNothing } from './compare.js'
import i18n from './i18n.js'

const facts = { meals: 'Breakfast and dinner', gateCloses: '10 pm', wifi: 'Included' }
const A = { rent: 700000, deposit: 1400000, walkMinutes: 7, facts, cost: { total: 785000, students: 5 }, record: { tier: 'stars', cases: 12, full: 9, wait: 20, rating: 3.9 }, reviews: { count: 3, score: 3.8 } }
const B = { rent: 800000, deposit: 900000, walkMinutes: 3, facts: { ...facts, gateCloses: '10:30 pm' }, cost: { total: 896000, students: 5 }, record: { tier: 'early', cases: 8, full: 8, wait: 13, rating: 4.6 }, reviews: { count: 1, score: null } }
const EMPTY = { facts: {} }
const rows = (...pgs) => Object.fromEntries(compareRows(i18n.t, pgs).map((row) => [row.key, row]))
const cells = (row) => row.cells.map(({ text, note }) => [text, note].filter(Boolean).join(' | '))

describe('the rows of Compare', () => {
  it('give each PG its value, and name the one that is best', () => {
    const all = rows(A, B)
    expect(all.cost.name).toBe('A month, really paid')
    expect(cells(all.cost)).toEqual(['₹7,850 | Lowest', '₹8,960'])
    expect(cells(all.wait)).toEqual(['20 days', '13 days | Fastest'])
    expect(cells(all.deposit)).toEqual(['₹14,000', '₹9,000 | Lowest'])
    expect(cells(all.walk)).toEqual(['7 min', '3 min | Nearest'])
    expect(cells(all.rating)).toEqual(['3.9', '4.6 | Best, early'])
    expect(cells(all.reviews)).toEqual(['3.8 | from 3 reviews', 'No score yet'])
  })
  it('say which cost is only advertised, and then call none of them the lowest', () => {
    const { cost } = rows(A, { ...B, cost: undefined })
    expect(cost.name).toBe('A month')
    expect(cells(cost)).toEqual(['₹7,850 | really paid', '₹8,000 | advertised'])
    const off = rows({ ...A, cost: undefined }, { ...B, cost: undefined }).cost
    expect([off.name, ...cells(off)]).toEqual(['A month, advertised', '₹7,000 | Lowest', '₹8,000'])
  })
  it('tell PGs that are the same from PGs that nobody knows anything about', () => {
    const nothing = (...pgs) => knowNothing(i18n.t, compareRows(i18n.t, pgs))
    expect([nothing(EMPTY, EMPTY), nothing(A, A), nothing(EMPTY, { ...EMPTY, walkMinutes: 5 }), nothing()]).toEqual([true, false, false, false])
  })
  it('know what is the same, also what nobody knows', () => {
    const all = rows(A, B)
    expect(Object.values(all).filter((row) => row.same).map((row) => row.key)).toEqual(['meals', 'rooms', 'wifi', 'powerBackup', 'visitors'])
    expect(cells(all.rooms)).toEqual(['Not known', 'Not known'])
    // One PG alone is not the same as anything.
    expect(compareRows(i18n.t, [A]).some((row) => row.same)).toBe(false)
  })
  it('say nothing about ratings while they are switched off, and leave out what no PG has', () => {
    const { record, reviews, ...off } = A
    expect(Object.keys(rows(off, EMPTY))).toEqual(['cost', 'deposit', 'walk', 'gateCloses', 'meals', 'rooms', 'wifi', 'powerBackup', 'visitors'])
    expect(rows({ ...A, record: { tier: 'none' }, reviews: { count: 0 } }, { ...B, record: { tier: 'few' }, reviews: { count: 0 } })).not.toHaveProperty('wait')
  })
  it('leave the place of a PG empty that is no longer there', () => {
    expect(cells(rows(A, undefined, B).walk)).toEqual(['7 min', '', '3 min | Nearest'])
    expect(rows(A, undefined).walk.same).toBe(false)
    expect(compareRows(i18n.t, [undefined])).toEqual([])
  })
})

describe('the places of Compare', () => {
  it('are those of the picture on a computer', () => {
    const size = { width: 1440, height: 620, top: 142, under: 100, side: 56, columns: 3 }
    expect(columnsOf(size).map(({ left }) => Math.round(left))).toEqual([440, 761, 1083])
    const { ground, places } = compareScene({ ...size, counts: [8, 12, 24] })
    expect(ground).toBe(496)
    expect(places.map((p) => [Math.round(p.left), p.tall])).toEqual([[440, 262], [761, 262], [1083, 262]])
    expect(places[0].width).toBe(163)
    // Many panes share the width of their column, and never reach the next one.
    expect(places[2].width).toBeLessThanOrEqual(columnsOf(size)[2].width)
  })
  it('put two beside each other on a phone, inside its edges', () => {
    const size = { width: 360, height: 400, top: 116, under: 92, side: 20, columns: 2, phone: true }
    const [one, two] = columnsOf(size)
    expect([one.left, two.left + two.width]).toEqual([20, 340])
    expect(two.left - one.left - one.width).toBe(16)
    const { ground, places } = compareScene({ ...size, counts: [12, 0] })
    expect(400 - ground).toBeGreaterThanOrEqual(92 + 20)
    expect(ground - places[0].tall).toBeGreaterThanOrEqual(116 + 24)
    expect(places[1].width).toBeLessThan(two.width)
  })
  it('begin at the left edge when there is no PG yet, like the words', () => {
    expect(columnsOf({ width: 1440, side: 56, columns: 3, start: 0 })[0].left).toBe(56)
  })
  it('stay in the middle of a very wide window', () => {
    const [first] = columnsOf({ width: 2000, side: 56, columns: 3 })
    expect(Math.round(first.left)).toBe(280 + 440)
  })
})
