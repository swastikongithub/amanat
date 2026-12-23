import { describe, expect, it } from 'vitest'
import { realCost } from '../src/domain/cost.js'
import { outcomeOf, peopleNeeded } from '../src/domain/decisions.js'
import { reviewScore, showsReview } from '../src/domain/studentReviews.js'

describe('how many people must agree', () => {
  it('is two when nothing came back, or when the owner could not be reached', () => {
    expect(peopleNeeded({ points: 0, ownerUnreached: false })).toBe(2)
    expect(peopleNeeded({ points: 100, ownerUnreached: true })).toBe(2)
    expect(peopleNeeded({ points: 35, ownerUnreached: false })).toBe(1)
  })

  const vote = (reviewer, decision) => ({ reviewer, decision })
  it('needs different people, who say the same', () => {
    expect(outcomeOf([vote('a', 'counted')], 1)).toBe('counted')
    expect(outcomeOf([vote('a', 'counted')], 2)).toBeNull()
    expect(outcomeOf([vote('a', 'counted'), vote('a', 'counted')], 2)).toBeNull()
    expect(outcomeOf([vote('a', 'counted'), vote('b', 'disputed')], 2)).toBeNull()
    expect(outcomeOf([vote('a', 'counted'), vote('b', 'disputed'), vote('c', 'disputed')], 2)).toBe('disputed')
    expect(outcomeOf([vote('a', 'counted'), vote('b', 'counted')], 2)).toBe('counted')
  })

  it('counts only the last word of each person', () => {
    expect(outcomeOf([vote('a', 'excluded'), vote('a', 'counted'), vote('b', 'counted')], 2)).toBe('counted')
  })
})

describe('reviews', () => {
  const review = (n, change) => ({ scores: [n, n, n, n, n], ...change })

  it('show a score from 3 on, not from 2', () => {
    expect(reviewScore([review(5), review(4)])).toEqual({ count: 2 })
    expect(reviewScore([review(5), review(4), { scores: [1, 2, 3, 4, 5] }])).toEqual({ count: 3, score: 4, parts: [3.3, 3.7, 4, 4.3, 4.7] })
    expect(reviewScore([])).toEqual({ count: 0 })
  })

  it('are public only when the proof passed, and not before the student wants it', () => {
    const passed = { status: 'passed', when: 'after' }
    expect(showsReview(passed, { movedOutOn: '2027-05-31' })).toBe(true)
    expect(showsReview(passed, { movedOutOn: undefined })).toBe(false)
    expect(showsReview({ ...passed, when: 'now' }, {})).toBe(true)
    for (const status of ['waiting', 'refused', 'removed']) expect(showsReview({ status, when: 'now' }, { movedOutOn: '2027-05-31' })).toBe(false)
    expect(showsReview({ ...passed, when: 'now', deletedAt: new Date() }, {})).toBe(false)
  })
})

describe('the real monthly cost', () => {
  const month = (rent, electricity = 0, other = 0) => ({ rent, electricity, other })
  it('is the average of what each student paid, whatever number of months they saved', () => {
    const students = [[month(700000, 60000, 20000), month(700000, 80000, 20000)], [month(700000, 50000, 30000)], [month(760000, 40000, 25000)]]
    expect(realCost(students)).toEqual({ students: 3, total: 798333, parts: { rent: 720000, electricity: 53333, other: 25000 } })
  })
  it('says nothing below 3 students', () => {
    expect(realCost([[month(700000)], [month(700000)]])).toBeNull()
    expect(realCost([[month(700000)], [month(700000)], []])).toBeNull()
  })
})
