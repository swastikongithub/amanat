import { describe, expect, it } from 'vitest'
import { betterRating, ownerView, pointsFor, ratingOf, recordOf, tierOf } from '../src/domain/scoring.js'

const rupees = (n) => n * 100
const points = (deposit, accepted, returned, when) => pointsFor({ owed: rupees(deposit - accepted), returned: rupees(returned), onTime: when === 'on time', overdue: when === '30 days overdue' })

describe('points for one case: the worked examples of the brief, section 10', () => {
  it.each([
    [10_000, 0, 10_000, 'on time', 100],
    [10_000, 0, 10_000, 'late', 70],
    [10_000, 0, 9_000, 'on time', 63],
    [10_000, 0, 5_000, 'on time', 35],
    [10_000, 2_000, 8_000, 'on time', 100],
    [10_000, 2_000, 4_000, 'late', 35],
    [10_000, 0, 0, '30 days overdue', 0],
  ])('deposit %i, accepted cuts %i, returned %i, %s: %i points', (deposit, accepted, returned, when, expected) => {
    expect(points(deposit, accepted, returned, when)).toBeCloseTo(expected, 9)
  })

  it('leaves a case out when nothing was owed, and waits while nothing is decided', () => {
    expect(points(10_000, 10_000, 0, 'on time')).toBeNull()
    expect(points(10_000, 0, 0, 'late')).toBeNull()
  })

  it('never lowers a score when more is paid, for every share from 0% to 100%', () => {
    for (const when of ['on time', 'late']) {
      let before = 0
      for (let share = 1; share <= 100; share++) {
        const now = points(10_000, 0, share * 100, when)
        expect(now, `${share}% ${when}`).toBeGreaterThanOrEqual(before)
        before = now
      }
    }
    // Paying more than was owed is as good as paying all of it.
    expect(points(10_000, 0, 12_000, 'on time')).toBe(100)
    // Paying the last part late never costs points compared with keeping it.
    expect(points(10_000, 0, 10_000, 'late')).toBeGreaterThanOrEqual(points(10_000, 0, 9_999, 'on time'))
  })
})

const many = (...pairs) => pairs.flatMap(([value, times]) => Array(times).fill(value))

describe('the rating: the worked examples of the brief, section 10', () => {
  it.each([
    ['100 x7, 70 x2, 35 x1, 0 x2', many([100, 7], [70, 2], [35, 1], [0, 2]), 3.6],
    ['the same, after one refuser pays in full late', many([100, 7], [70, 3], [35, 1], [0, 1]), 3.9],
    ['100, 100, 70, 35, 0', [100, 100, 70, 35, 0], 3.1],
  ])('%s', (_, list, expected) => expect(ratingOf(list)).toBe(expected))

  it('shows counts only for 100 x4, and never stars below 5 cases', () => {
    expect(ratingOf(many([100, 4]))).toBeNull()
    expect(tierOf(4)).toBe('counts')
    expect([0, 1, 2, 3, 4, 5, 9, 10, 40].map(tierOf)).toEqual(['none', 'few', 'few', 'counts', 'counts', 'early', 'early', 'stars', 'stars'])
  })

  it('rounds half up, and is not fooled by computer fractions', () => {
    expect(ratingOf([61, 61, 61, 61, 61])).toBe(3.1)
    expect(ratingOf([59, 59, 59, 59, 59])).toBe(3)
    expect(ratingOf(many([100, 10]))).toBe(5)
    expect(ratingOf(many([0, 10]))).toBe(0)
  })
})

describe('the public record', () => {
  const one = (change) => ({ state: 'counted', points: 100, movedOutOn: '2026-05-31', fullOn: '2026-06-20', dueOn: '2026-06-30', deposit: 1400000, returned: 1400000, tracked: true, ...change })
  const today = '2026-12-01'

  it('counts each kind, the typical wait, and how the cases were logged', () => {
    const cases = [
      one(), one({ fullOn: '2026-06-10' }), one({ points: 70, fullOn: '2026-07-20', tracked: false }), one({ points: 35, returned: 700000, fullOn: undefined }), one({ points: 0, returned: 0, fullOn: undefined, tracked: false }),
      one({ state: 'disputed' }),
    ]
    expect(recordOf(cases, today)).toMatchObject({ tier: 'early', rating: 3.1, cases: 5, onTime: 2, late: 1, part: 1, none: 1, full: 3, wait: 20, tracked: 3, reported: 2, disputed: 1, parts: [0.5] })
  })

  it('counts money that came back before the last day as no wait, never as less than none', () => {
    const early = one({ fullOn: '2026-05-29' })
    expect(recordOf([early, early, early], today).wait).toBe(0)
    // Nobody waited 5 days less than nothing, so this student does not shorten the wait of the others.
    expect(recordOf([one({ fullOn: '2026-05-21' }), one({ fullOn: '2026-05-21' }), one({ fullOn: '2026-06-10' }), one({ fullOn: '2026-06-20' })], today).wait).toBe(5)
  })

  it('never counts a case that is disputed, left out, or still being checked', () => {
    const others = ['disputed', 'excluded', 'in_review', 'submitted', 'refunded_full'].map((state) => one({ state, points: 0 }))
    expect(recordOf([...others, one(), one(), one(), one(), one()], today)).toMatchObject({ cases: 5, rating: 5, none: 0 })
  })

  it('uses move-outs of the last 24 months only', () => {
    expect(recordOf([one({ movedOutOn: '2024-11-30' }), one({ movedOutOn: '2024-12-01' }), one(), one()], today).cases).toBe(3)
  })

  it('shows nothing that could point to a person below 5 cases', () => {
    expect(recordOf([one()], today)).toEqual({ tier: 'few', cases: undefined, disputed: 0 })
    expect(recordOf([one(), one()], today)).toEqual({ tier: 'few', cases: undefined, disputed: 0 })
    const half = one({ points: 35, returned: 700000, fullOn: undefined })
    for (const cases of [[half], [half, half], [half, half, half], [half, half, half, one()]]) {
      expect(recordOf(cases, today).lines).toBeUndefined()
      expect(recordOf(cases, today).parts).toBeUndefined()
    }
    expect(recordOf([], today)).toEqual({ tier: 'none', cases: undefined, disputed: 0 })
    const { lines } = recordOf([one(), one(), one(), one(), one({ points: 0, returned: 0, fullOn: undefined })], today)
    expect(lines).toHaveLength(5)
    // A year, amounts and a number of days. No date, no name, no room.
    expect(lines.at(-1)).toEqual({ year: '2026', paid: 1400000, back: 0 })
    expect(lines[0]).toEqual({ year: '2026', paid: 1400000, back: 1400000, days: 20 })
  })
})

describe('what an owner can gain', () => {
  const twelve = [...Array(7).fill(100), 70, 70, 35, 0, 0]
  it('is the second worked example of the brief: 3.6 becomes 3.9 after one refuser is paid', () => {
    expect([ratingOf(twelve), betterRating(twelve)]).toEqual([3.6, 3.9])
    expect(betterRating([100, 100, 100, 100, 100])).toBeNull()
    expect(betterRating([0, 0, 100])).toBeNull()
  })

  it('counts how often the owner answered, only where we told them', () => {
    const c = { state: 'counted', points: 100, movedOutOn: '2027-05-31' }
    expect(ownerView([{ ...c, told: true, replied: true }, { ...c, told: true, replied: false }, c], '2027-08-01')).toEqual({ replies: { told: 2, replied: 1 } })
  })
})
