import { describe, expect, it } from 'vitest'
import { NO_FILTERS, costBars, fits, marked, narrow, readFilters, wayOut } from './find.js'

const pg = (area, type, rent, cost) => ({ area, type, rent, ...(cost && { cost: { total: cost } }) })
const LIST = [pg('Law Gate', 'boys', 700000, 785000), pg('Green Valley', 'girls', 650000), pg('Law Gate', 'co-living', 950000), pg('Green Valley', 'boys')]
const want = (change) => ({ ...NO_FILTERS, ...change })

it('filters like the server: co-living fits both, the real cost counts, an unknown cost never fits', () => {
  const count = (change) => LIST.filter((p) => fits(p, want(change))).length
  expect([count({}), count({ who: 'girls' }), count({ area: 'Law Gate' }), count({ max: '7000' }), count({ max: '7850' }), count({ max: '99999' })]).toEqual([4, 2, 2, 1, 2, 3])
})

it('narrows the whole list like the server, also by name and area', () => {
  const list = { total: 2, sort: 'cost', pgs: [{ ...LIST[0], name: 'Test P.G. 1' }, { ...LIST[1], name: 'Test PG 2' }] }
  const names = (change) => narrow(list, want(change)).pgs.map((p) => p.name)
  expect([names({}), names({ q: 'p g 1' }), names({ q: 'green TEST' }), names({ who: 'boys' }), names({ q: 'zzz' })]).toEqual([['Test P.G. 1', 'Test PG 2'], ['Test P.G. 1'], ['Test PG 2'], ['Test P.G. 1'], []])
  expect(narrow(list, want({ who: 'boys' }))).toMatchObject({ total: 1, sort: 'cost' })
})

it('reads only filters that exist from the address', () => {
  expect(readFilters(new URLSearchParams('q= pg 1 &area=Law+Gate&who=girls&max=9000'))).toEqual({ q: 'pg 1', area: 'Law Gate', who: 'girls', max: '9000' })
  expect(readFilters(new URLSearchParams('area=Mars&who=cats&max=-1'))).toEqual(NO_FILTERS)
})

describe('the bars of the cost', () => {
  it('count every known cost once, from a round amount to a round amount', () => {
    expect(costBars(LIST)).toEqual({ from: 6000, to: 9500, step: 500, bars: [1, 0, 0, 1, 0, 0, 1] })
    const many = costBars([pg('', '', 500000), pg('', '', 4500000)])
    expect(many.bars.length).toBeLessThanOrEqual(16)
    expect(many.bars.reduce((a, b) => a + b)).toBe(2)
    expect(many.to).toBeGreaterThanOrEqual(45000)
  })
  it('work with one cost, and with none', () => {
    expect(costBars([pg('', '', 700000)])).toEqual({ from: 7000, to: 8000, step: 500, bars: [1, 0] })
    expect(costBars([pg('', '')])).toBe(null)
  })
})

describe('when nothing fits', () => {
  it('raises the cost just enough', () => {
    expect(wayOut(LIST, want({ area: 'Law Gate', max: '5000' }))).toEqual({ key: 'max', change: { max: '8000' }, count: 1, lowest: 785000 })
  })
  it('says when the cost is unknown', () => {
    expect(wayOut([pg('Law Gate', 'boys')], want({ max: '5000' }))).toEqual({ key: 'unknown', change: { max: '' }, count: 1 })
  })
  it('names the area, then who it is for', () => {
    expect(wayOut([LIST[1]], want({ area: 'Law Gate' }))).toEqual({ key: 'area', change: { area: '' }, count: 1 })
    expect(wayOut([LIST[1]], want({ who: 'boys' }))).toEqual({ key: 'who', change: { who: '' }, count: 1 })
  })
  it('clears all of them when one is not enough, and only the name when no PG has it', () => {
    expect(wayOut([LIST[1]], want({ who: 'boys', area: 'Law Gate' }))).toEqual({ key: 'several', change: { area: '', who: '', max: '' }, count: 1 })
    expect(wayOut([], want({ q: 'zzz', who: 'boys' }))).toEqual({ key: 'q', change: { q: '' } })
  })
})

it('marks what was typed in a name', () => {
  expect(marked('Test PG 11', 'pg 1')).toEqual([['Test ', false], ['PG 1', true], ['1', false]])
  expect(marked('Test PG 1', '1 test')).toEqual([['Test', true], [' PG ', false], ['1', true]])
  expect(marked('Test PG 1', 'gate')).toEqual([['Test PG 1', false]])
})
