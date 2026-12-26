import { describe, expect, it } from 'vitest'
import { NO_FILTERS, chosenWords, costSteps, fits, marked, narrow, orderOf, readFilters, recall, waysOut } from './find.js'
import i18n from './i18n.js'

const pg = (area, type, rent, cost) => ({ area, type, rent, ...(cost && { cost: { total: cost } }) })
const LIST = [pg('Law Gate', 'boys', 700000, 785000), pg('Green Valley', 'girls', 650000), pg('Law Gate', 'co-living', 950000), pg('Green Valley', 'boys')]
const want = (change) => ({ ...NO_FILTERS, ...change })

it('filters like the server: co-living fits both, the real cost counts, an unknown cost never fits', () => {
  const count = (change) => LIST.filter((p) => fits(p, want(change))).length
  expect([count({}), count({ who: 'girls' }), count({ area: 'Law Gate' }), count({ max: '7000' }), count({ max: '7850' }), count({ max: '99999' })]).toEqual([4, 2, 2, 1, 2, 3])
})

it('keeps a PG for boys and for girls while nobody knows who it is for', () => {
  const open = pg('Law Gate')
  expect([fits(open, want({ who: 'boys' })), fits(open, want({ who: 'girls' })), fits(open, want({ who: 'girls', area: 'Green Valley' }))]).toEqual([true, true, false])
})

it('narrows the whole list like the server, also by name and area', () => {
  const list = { total: 2, sort: 'cost', pgs: [{ ...LIST[0], name: 'Test P.G. 1' }, { ...LIST[1], name: 'Test PG 2' }] }
  const names = (change) => narrow(list, want(change)).pgs.map((p) => p.name)
  expect([names({}), names({ q: 'p g 1' }), names({ q: 'green TEST' }), names({ who: 'boys' }), names({ q: 'zzz' })]).toEqual([['Test P.G. 1', 'Test PG 2'], ['Test P.G. 1'], ['Test PG 2'], ['Test P.G. 1'], []])
  expect(narrow(list, want({ who: 'boys' }))).toMatchObject({ total: 1, sort: 'cost' })
})

describe('the list of the last visit', () => {
  const LAST = { total: 4, at: 5, pgs: [
    { ...LIST[0], name: 'Test PG 1', walkMinutes: 7, record: { tier: 'stars', rating: 3.6, cases: 12, full: 9 }, reviews: { score: 3.8 } },
    { ...LIST[1], name: 'Test PG 2', walkMinutes: 12, record: { tier: 'early', rating: 4.6, cases: 5, full: 5 }, reviews: { count: 0 } },
    { ...LIST[2], name: 'Test PG 3', walkMinutes: 5, record: { tier: 'counts', cases: 4, full: 3 }, reviews: { score: 4.1 } },
    { ...LIST[3], name: 'Test PG 4', record: { tier: 'none' }, reviews: { count: 0 } },
  ] }
  const names = (list, sort, change) => recall(list, want(change), sort).pgs.map((p) => p.name.slice(-1)).join('')

  it('stands in the order that is asked for, like on the server, with what nobody knows at the end', () => {
    const on = { ...LAST, sort: 'cost' }
    expect([names(on, ''), names(on, 'deposit'), names(on, 'walk'), names(on, 'cost'), names(on, 'reviews')]).toEqual(['2134', '2134', '3124', '2134', '3124'])
    expect(recall(on, want({}), '')).toMatchObject({ sort: 'deposit', total: 4 })
    expect(names(on, 'walk', { area: 'Law Gate' })).toBe('31')
  })
  it('goes by the walk while ratings are switched off, whatever an old address asks for', () => {
    const off = { ...LAST, pgs: LAST.pgs.map(({ record, reviews, ...p }) => p) }
    expect([names(off, ''), names(off, 'deposit'), names(off, 'reviews'), names(off, 'cost')]).toEqual(['3124', '3124', '3124', '2134'])
    expect(recall(off, want({}), 'deposit')).not.toHaveProperty('sort')
  })
})

it('never calls a list ordered by a walk or a cost that nobody knows', () => {
  const unknown = [{ name: 'Test PG 1' }, { name: 'Test PG 2' }]
  expect([orderOf('walk', unknown), orderOf('cost', unknown), orderOf('deposit', unknown), orderOf('walk', [])]).toEqual(['name', 'name', 'deposit', 'walk'])
  expect([orderOf('walk', [...unknown, { walkMinutes: 0 }]), orderOf('cost', [...unknown, { rent: 700000 }])]).toEqual(['walk', 'cost'])
})

it('reads only filters that exist from the address', () => {
  expect(readFilters(new URLSearchParams('q= pg 1 &area=Law+Gate&who=girls&max=9000'))).toEqual({ q: 'pg 1', area: 'Law Gate', who: 'girls', max: '9000' })
  expect(readFilters(new URLSearchParams('area=Mars&who=cats&max=-1'))).toEqual(NO_FILTERS)
})

it('says in words what is chosen', () => {
  const words = (change) => chosenWords(i18n.t, want(change))
  expect([words({}), words({ who: 'girls', area: 'Law Gate', max: '6000' }), words({ who: 'boys' }), words({ q: 'pg 2', area: 'Green Valley' })]).toEqual([
    'Anyone, both areas, any cost', 'Girls, Law Gate, ₹6,000', 'Boys, both areas, any cost', '“pg 2”, anyone, Green Valley, any cost',
  ])
})

describe('the amounts to choose from', () => {
  const costs = (...rupees) => rupees.map((r) => pg('', '', r && r * 100))
  const shows = (list, amount) => list.filter((p) => fits(p, want({ max: amount }))).length

  it('are round, and each one shows other PGs than the next, never none and never all', () => {
    expect(costSteps(costs(6960, 7850, 7850, 8960))).toEqual(['7000', '8000'])
    // 7,000 and 8,000 would show the same one, so only the first of them is there.
    expect(costSteps(costs(5500, 6400, 9500, 11000))).toEqual(['6000', '7000', '10000'])
  })
  it('are at most three, spread over the PGs', () => {
    const many = costs(...Array.from({ length: 40 }, (_, i) => 5000 + i * 250))
    const steps = costSteps(many)
    expect(steps).toHaveLength(3)
    expect(steps.map((s) => shows(many, s) / many.length).map((part, i) => Math.abs(part - (i + 1) / 4) < 0.08)).toEqual([true, true, true])
    for (const list of [many, costs(900, 45000, 45200, 100), costs(7850, 6500, 9500, undefined)]) {
      const counts = costSteps(list).map((s) => shows(list, s))
      expect(new Set(counts).size).toBe(counts.length)
      for (const n of counts) { expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(list.length) }
    }
  })
  it('are two on a phone, where they stand in one line', () => {
    expect(costSteps(costs(5500, 6400, 7400, 9500, 11000), '', 2)).toEqual(['7000', '8000'])
    expect(costSteps(costs(5500, 6400, 7400, 9500, 11000), '9500', 2)).toEqual(['7000', '9500'])
  })
  it('are finer when the PGs cost nearly the same, and only then', () => {
    expect(costSteps(costs(6500, 8500))).toEqual(['7000'])
    expect(costSteps(costs(7100, 7450, 7900))).toEqual(['7500'])
  })
  it('are none when there is nothing to choose', () => {
    expect([costSteps([]), costSteps(costs(undefined, undefined)), costSteps(costs(7000)), costSteps(costs(7000, 7000))]).toEqual([[], [], [], []])
  })
  it('always hold the amount that is chosen, also one from an address or from a way out', () => {
    expect(costSteps(costs(6960, 7850, 7850, 8960), '7000')).toEqual(['7000', '8000'])
    expect(costSteps(costs(6960, 7850, 7850, 8960), '5000')).toEqual(['5000', '7000', '8000'])
    expect(costSteps(costs(5500, 6400, 9500, 11000), '7500')).toEqual(['6000', '7500', '10000'])
    expect(costSteps([], '8500')).toEqual(['8500'])
  })
})

describe('when nothing fits', () => {
  it('raises the cost just enough', () => {
    expect(waysOut(LIST, want({ area: 'Law Gate', max: '5000' }))).toEqual([{ key: 'max', change: { max: '8000' }, count: 1, lowest: 785000 }])
  })
  it('says when the cost is unknown', () => {
    expect(waysOut([pg('Law Gate', 'boys')], want({ max: '5000' }))).toEqual([{ key: 'unknown', change: { max: '' }, count: 1 }])
  })
  it('names the area, then who it is for', () => {
    expect(waysOut([LIST[1]], want({ area: 'Law Gate' }))).toEqual([{ key: 'area', change: { area: '' }, count: 1 }])
    expect(waysOut([LIST[1]], want({ who: 'boys' }))).toEqual([{ key: 'who', change: { who: '' }, count: 1 }])
  })
  it('knows every single change that helps, the cost first', () => {
    expect(waysOut(LIST, want({ area: 'Law Gate', max: '6500' })).map((way) => [way.key, way.count])).toEqual([['max', 1], ['area', 1]])
  })
  it('clears all of them when one is not enough, and only the name when no PG has it', () => {
    expect(waysOut([LIST[1]], want({ who: 'boys', area: 'Law Gate' }))).toEqual([{ key: 'several', change: { area: '', who: '', max: '' }, count: 1 }])
    expect(waysOut([], want({ q: 'zzz', who: 'boys' }))).toEqual([{ key: 'q', change: { q: '' } }])
  })
})

it('marks what was typed in a name', () => {
  expect(marked('Test PG 11', 'pg 1')).toEqual([['Test ', false], ['PG 1', true], ['1', false]])
  expect(marked('Test PG 1', '1 test')).toEqual([['Test', true], [' PG ', false], ['1', true]])
  expect(marked('Test PG 1', 'gate')).toEqual([['Test PG 1', false]])
})
