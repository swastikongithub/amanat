import { describe, expect, it } from 'vitest'
import { MOST_PANES, fit, glowOf, groupsOf, panesOf } from './light.js'
import { REFLECTION, SKIES } from './skies.js'

const record = (onTime, late, part, none, more) => ({ tier: 'early', cases: onTime + late + part + none, onTime, late, part, none, ...more })
const count = (panes) => ['onTime', 'late', 'part', 'none'].map((kind) => panes.filter((p) => p.kind === kind).length)

describe('a record as panes', () => {
  it('is one clear sheet without a record, with 1 or 2 cases, and with ratings switched off', () => {
    for (const none of [undefined, null, { tier: 'none', disputed: 0 }, { tier: 'few', disputed: 1 }]) expect(panesOf(none)).toBeNull()
  })

  it('stands in one order: on time, late, in part, nothing', () => {
    expect(panesOf(record(2, 1, 1, 1, { parts: [0.42] }))).toEqual([
      { kind: 'onTime', fill: 1 }, { kind: 'onTime', fill: 1 }, { kind: 'late', fill: 1 }, { kind: 'part', fill: 0.42 }, { kind: 'none', fill: 0 },
    ])
  })

  it('fills a part to half while single cases are not public, and to its real share after that, fullest first', () => {
    expect(panesOf(record(1, 0, 2, 0, { tier: 'counts' })).map((p) => p.fill)).toEqual([1, 0.5, 0.5])
    expect(panesOf(record(2, 0, 3, 0, { parts: [0.1, 0.9, 0.35] })).map((p) => p.fill)).toEqual([1, 1, 0.9, 0.35, 0.1])
  })

  it('shows more than 24 cases as 24 panes in the same shares, and never hides a kind', () => {
    expect(panesOf(record(12, 6, 4, 2, { parts: [1, 2, 3, 4].map((n) => n / 5) }))).toHaveLength(24)
    const sixty = panesOf(record(38, 12, 6, 4, { parts: [0.9, 0.8, 0.6, 0.5, 0.3, 0.1] }))
    expect(count(sixty)).toEqual([15, 5, 2, 2])
    // Six shares on two panes: the middle of each half.
    expect(sixty.filter((p) => p.kind === 'part').map((p) => Number(p.fill.toFixed(4)))).toEqual([0.7667, 0.3])
    expect(count(panesOf(record(497, 1, 1, 1, { parts: [0.4] })))).toEqual([21, 1, 1, 1])
    for (let cases = 25; cases < 200; cases += 7) expect(panesOf(record(cases - 9, 3, 5, 1, { parts: [0.5, 0.4, 0.3, 0.2, 0.1] }))).toHaveLength(MOST_PANES)
  })
})

describe('where panes stand', () => {
  const twelve = panesOf(record(7, 2, 1, 2, { parts: [0.42] }))

  it('puts every edge on a whole pixel of the screen, with equal panes and even gaps', () => {
    for (const scale of [1, 1.25, 1.5, 2, 3]) for (const n of [1, 3, 5, 12, 21, 24]) for (const width of [190.4, 212, 346, 624]) {
      const place = fit(Array(n).fill({ kind: 'onTime', fill: 1 }), { left: 22.3, width, ground: 578.4, tall: 270 }, scale)
      const starts = Array.from({ length: n }, (_, i) => place.at(i))
      for (const css of [place.left, place.top, place.tall, place.pane, place.ground, ...starts]) expect(Math.abs(css * scale - Math.round(css * scale))).toBeLessThan(1e-6)
      expect(place.width).toBeLessThanOrEqual(width + 1)
      const gaps = starts.slice(1).map((x, i) => Math.round((x - starts[i] - place.pane) * scale))
      expect(Math.min(...gaps, 1)).toBeGreaterThan(0)
      if (n > 1) expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(Math.min(...gaps) < 8 ? 0 : 1)
      expect(place.at(n - 1) + place.pane).toBeCloseTo(place.width)
    }
  })

  it('fills the width of a phone exactly, so that the panes line up with the text', () => {
    for (const scale of [2, 3]) for (const width of [316, 346, 368]) expect(fit(twelve, { left: 22, width, ground: 578, tall: 270 }, scale)).toMatchObject({ left: 22, width })
  })

  it('never makes a pane wider than it may be, and one clear sheet never wider than the room', () => {
    expect(fit(twelve.slice(0, 3), { left: 0, width: 624, ground: 668, tall: 456 }, 2).pane).toBe(46)
    expect(fit(null, { left: 430, width: 420, ground: 636, tall: 372 }, 2)).toMatchObject({ left: 430, width: 420, top: 264, tall: 372 })
    expect(fit(null, { left: 22, width: 100, ground: 636, tall: 372 }, 2).width).toBe(100)
  })

  it('gives the middle of each kind, for the numbers under it', () => {
    const place = fit(twelve, { left: 566, width: 614, ground: 668, tall: 456, most: 42 }, 2)
    const groups = groupsOf(twelve, place)
    expect(groups.map((g) => [g.kind, g.count])).toEqual([['onTime', 7], ['late', 2], ['part', 1], ['none', 2]])
    expect(groups[0].middle).toBeCloseTo(place.middle(3), 0)
    expect(groups[1].middle).toBeCloseTo((place.middle(7) + place.middle(8)) / 2, 0)
  })
})

it('throws warm light around warm panes, none around dark ones, and nothing at the edge of its picture', () => {
  const panes = panesOf(record(3, 0, 0, 3))
  const place = fit(panes, { left: 100, width: 300, ground: 600, tall: 300 }, 1)
  const glow = (filled) => glowOf(panes, filled, place, { ...SKIES.Dusk, reflection: REFLECTION }, 200)
  const lit = glow(panes.map((p) => p.fill))
  const alpha = ({ data, width }, x, y) => data[(Math.round(y) * width + Math.round(x)) * 4 + 3]
  const middle = lit.height / 2
  expect(alpha(lit, lit.width * 0.35, middle)).toBeGreaterThan(120)
  expect(alpha(lit, lit.width * 0.35, middle)).toBeGreaterThan(4 * alpha(lit, lit.width * 0.75, middle))
  for (const [x, y] of [[0, middle], [lit.width - 1, middle], [lit.width / 2, 0]]) expect(alpha(lit, x, y)).toBeLessThan(4)
  expect(glow(panes.map(() => 0)).data.every((v) => v === 0)).toBe(true)
})
