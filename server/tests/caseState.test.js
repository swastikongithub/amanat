import { describe, expect, it } from 'vitest'
import { canMove, dueDate, resultOf } from '../src/domain/caseState.js'
import { addDays, addMonths, addYears } from '../src/domain/dates.js'

describe('the refund due date', () => {
  it('uses the days agreed in writing', () => {
    expect(dueDate({ movedOutOn: '2027-05-31', refundDays: 45 })).toBe('2027-07-15')
    expect(dueDate({ movedOutOn: '2027-05-31', refundDays: 0 })).toBe('2027-05-31')
  })

  it('is 30 days after moving out when nothing was agreed', () => {
    expect(dueDate({ movedOutOn: '2027-05-31' })).toBe('2027-06-30')
    expect(dueDate({ movedOutOn: '2028-01-31' })).toBe('2028-03-01')
  })
})

describe('the state of a deposit', () => {
  const facts = { deposit: 1400000, cuts: [], refunds: [], movedOutOn: '2027-05-31', dueOn: '2027-06-30' }
  const state = (today, change) => resultOf({ ...facts, today, ...change })
  const refund = (amount, on) => ({ amount, on })

  it.each([
    ['2027-05-31', 'moved_out'], ['2027-06-29', 'moved_out'],
    ['2027-06-30', 'refund_due'], ['2027-07-29', 'refund_due'],
    ['2027-07-30', 'not_refunded'], ['2029-01-01', 'not_refunded'],
  ])('with nothing back, on %s it is %s', (today, expected) => expect(state(today).state).toBe(expected))

  it('is full or part as soon as money comes back, on any day', () => {
    expect(state('2027-06-10', { refunds: [refund(1400000, '2027-06-10')] })).toMatchObject({ state: 'refunded_full', onTime: true, returned: 1400000, owed: 1400000 })
    expect(state('2027-08-10', { refunds: [refund(500000, '2027-08-10')] })).toMatchObject({ state: 'refunded_part', returned: 500000 })
  })

  it('reopens when more comes back later', () => {
    const refunds = [refund(500000, '2027-06-20'), refund(900000, '2027-09-01')]
    expect(state('2027-09-01', { refunds })).toMatchObject({ state: 'refunded_full', onTime: false, fullOn: '2027-09-01' })
  })

  it('is on time on the due date itself, and late the day after', () => {
    expect(state('2027-07-05', { refunds: [refund(1400000, '2027-06-30')] }).onTime).toBe(true)
    expect(state('2027-07-05', { refunds: [refund(1400000, '2027-07-01')] }).onTime).toBe(false)
  })

  it('takes off only the cuts that the student accepted', () => {
    const cuts = [{ amount: 300000, response: 'accepted' }, { amount: 50000, response: 'refused' }, { amount: 70000 }]
    expect(state('2027-06-10', { cuts, refunds: [refund(1100000, '2027-06-10')] })).toMatchObject({ owed: 1100000, state: 'refunded_full' })
  })

  it('owes nothing when the accepted cuts eat the whole deposit, and never less than nothing', () => {
    expect(state('2027-08-10', { cuts: [{ amount: 1500000, response: 'accepted' }] })).toMatchObject({ owed: 0, state: 'refunded_full' })
  })
})

describe('moving from state to state', () => {
  it.each([
    ['active', 'notice_given'], ['active', 'moved_out'], ['notice_given', 'moved_out'], ['moved_out', 'refund_due'],
    ['refund_due', 'refunded_full'], ['refund_due', 'refunded_part'], ['refund_due', 'not_refunded'],
    ['refunded_full', 'submitted'], ['refunded_part', 'submitted'], ['not_refunded', 'submitted'],
    ['submitted', 'owner_notified'], ['owner_notified', 'in_review'], ['in_review', 'counted'], ['in_review', 'disputed'], ['in_review', 'excluded'],
    // A later refund always reopens the result.
    ['not_refunded', 'refunded_part'], ['refunded_part', 'refunded_full'], ['counted', 'refunded_full'], ['submitted', 'refunded_part'], ['disputed', 'refunded_full'],
    // Left out: the student may send it again with better proof.
    ['excluded', 'not_refunded'], ['excluded', 'refunded_part'],
  ])('%s can become %s', (from, to) => expect(canMove(from, to)).toBe(true))

  it.each([
    ['active', 'submitted'], ['active', 'refunded_full'], ['moved_out', 'submitted'], ['refund_due', 'submitted'], ['refunded_full', 'counted'], ['submitted', 'counted'],
    ['owner_notified', 'counted'], ['counted', 'active'], ['excluded', 'counted'], ['refunded_full', 'not_refunded'],
  ])('%s can never become %s', (from, to) => expect(canMove(from, to)).toBe(false))
})

describe('dates across months and years', () => {
  it('finds the date two years later, and is careful with 29 February', () => {
    expect(addYears('2027-06-30', 2)).toBe('2029-06-30')
    // There is no 29 February 2030. The earlier day is the safe one for a deadline.
    expect(addYears('2028-02-29', 2)).toBe('2030-02-28')
    expect(addYears('2028-02-29', 4)).toBe('2032-02-29')
    expect(addYears('2026-02-28', 2)).toBe('2028-02-28')
  })

  it('counts months back from a long month to a short one', () => {
    expect(addMonths('2029-08-31', -6)).toBe('2029-02-28')
    expect(addMonths('2028-08-31', -6)).toBe('2028-02-29')
    expect(addMonths('2029-01-15', -3)).toBe('2028-10-15')
    expect(addMonths('2029-12-31', -1)).toBe('2029-11-30')
  })

  it('counts days across a leap day', () => expect(addDays('2028-02-28', 2)).toBe('2028-03-01'))
})
