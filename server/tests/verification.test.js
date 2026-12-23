import { describe, expect, it } from 'vitest'
import { fraudFlags, payeeKnownBy, verifyStay } from '../src/domain/verification.js'

const stay = { building: 'pg1', movedIn: '2026-08-04', movedOut: '2027-05-31' }
const paper = { type: 'agreement', checked: true }
const upi = (month, change) => ({ month, method: 'upi', transactionId: `T${month}`, checked: true, payeeKnown: true, ...change })
const cash = (month, change) => ({ month, method: 'cash', checked: true, fromPg: true, ...change })
const check = (change) => verifyStay({ stay, papers: [paper], payments: [], confirmation: null, ...change })

describe('route A: the owner confirms', () => {
  const confirmation = { ownerVerified: true, building: 'pg1', movedIn: '2026-08-04', movedOut: '2027-05-31' }

  it('is enough on its own, when the owner account is verified and the details match', () => {
    expect(check({ papers: [], confirmation })).toMatchObject({ verified: true, route: 'A' })
  })

  it.each([
    ['an owner account that nobody verified', { ownerVerified: false }],
    ['a link that the student could have opened', { ownerVerified: undefined, openedLink: true }],
    ['another building', { building: 'pg2' }],
    ['another first day', { movedIn: '2026-08-05' }],
    ['another last day', { movedOut: '2027-04-30' }],
  ])('does not count %s', (_, change) => {
    expect(check({ papers: [], confirmation: { ...confirmation, ...change } })).toMatchObject({ verified: false, route: null })
  })
})

describe('route B: a paper and payments', () => {
  it.each(['agreement', 'police_form'])('takes a checked %s and rent for 2 different months to a known account', (type) => {
    expect(check({ papers: [{ type, checked: true }], payments: [upi('2026-08'), upi('2026-09')] })).toMatchObject({ verified: true, route: 'B' })
  })

  it('does not count two payments in the same month as two months', () => {
    expect(check({ payments: [upi('2026-08'), upi('2026-08', { transactionId: 'OTHER' })] })).toMatchObject({ verified: false, missing: ['months'] })
  })

  it('does not count one payment for two months', () => {
    expect(check({ payments: [upi('2026-08', { transactionId: 'SAME' }), upi('2026-09', { transactionId: 'SAME' })] })).toMatchObject({ verified: false })
  })

  it.each([
    ['no paper', { papers: [] }, 'paper'],
    ['a paper that nobody checked', { papers: [{ type: 'agreement', checked: false }] }, 'paper'],
    ['another kind of paper', { papers: [{ type: 'deposit_receipt', checked: true }] }, 'paper'],
  ])('fails with %s', (_, change, missing) => {
    expect(check({ payments: [upi('2026-08'), upi('2026-09')], ...change })).toMatchObject({ verified: false, missing: [missing] })
  })

  it.each([
    ['money that went to an unknown account', { payeeKnown: false }],
    ['a payment that nobody checked', { checked: false }],
    ['a month before the student moved in', { month: '2026-07' }],
    ['a month after the student left', { month: '2027-06' }],
  ])('does not count %s', (_, change) => {
    expect(check({ payments: [upi('2026-08'), upi('2026-09', change)] })).toMatchObject({ verified: false, missing: ['months'] })
  })
})

describe('route C: a paper and receipts for cash', () => {
  it('takes a checked paper and receipts from the PG for 2 different months', () => {
    expect(check({ payments: [cash('2026-08'), cash('2026-09')] })).toMatchObject({ verified: true, route: 'C' })
  })

  it.each([
    ['receipts for one month only', [cash('2026-08'), cash('2026-08')]],
    ['a receipt that is not from the PG', [cash('2026-08'), cash('2026-09', { fromPg: false })]],
    ['receipts that nobody checked', [cash('2026-08'), cash('2026-09', { checked: false })]],
  ])('fails with %s', (_, payments) => {
    expect(check({ payments })).toMatchObject({ verified: false, missing: ['months'] })
  })

  it('does not add one cash month to one bank month: each route needs its own two', () => {
    expect(check({ payments: [cash('2026-08'), upi('2026-09')] })).toMatchObject({ verified: false })
  })
})

it('someone with nothing is unverified, and learns what is missing', () => {
  expect(check({ papers: [] })).toEqual({ verified: false, route: null, missing: ['paper', 'months'] })
})

describe('an account of the PG is known', () => {
  const facts = { onDocument: false, confirmedByOwner: false, verifiedStays: 0, reviewerReason: undefined }
  it.each([
    ['on a PG document', { onDocument: true }, 'document'],
    ['confirmed by a verified owner', { confirmedByOwner: true }, 'owner'],
    ['seen in 3 verified stays', { verifiedStays: 3 }, 'stays'],
    ['accepted by a reviewer who wrote why', { reviewerReason: 'Same name as on the board' }, 'reviewer'],
    ['seen in 2 verified stays only', { verifiedStays: 2 }, null],
    ['accepted by a reviewer without a reason', { reviewerReason: '  ' }, null],
    ['nothing', {}, null],
  ])('%s', (_, change, by) => expect(payeeKnownBy({ ...facts, ...change })).toBe(by))
})

describe('signs that a person must look', () => {
  const facts = { files: ['a', 'b'], sameFiles: [], startedOn: '2026-08-04', refundedOn: undefined, refundedInFull: false }

  it('stays quiet for an ordinary stay', () => {
    expect(fraudFlags(facts)).toEqual([])
    expect(fraudFlags({ ...facts, refundedOn: '2027-06-20', refundedInFull: true })).toEqual([])
  })

  it('flags a file that is also in another stay, and more accounts sharing one file', () => {
    expect(fraudFlags({ ...facts, sameFiles: [{ stay: 's2', student: 'me', sameStudent: true }] })).toEqual([{ kind: 'same_file', stays: 1 }])
    expect(fraudFlags({ ...facts, sameFiles: [{ stay: 's2', student: 'x' }, { stay: 's3', student: 'y' }, { stay: 's4', student: 'y' }] }))
      .toEqual([{ kind: 'same_file', stays: 3 }, { kind: 'shared_by_accounts', accounts: 3 }])
  })

  it('flags a good result when the stay was logged less than 30 days before the money came back', () => {
    const late = { ...facts, refundedInFull: true, startedOn: '2027-06-01' }
    expect(fraudFlags({ ...late, refundedOn: '2027-06-30' })).toEqual([{ kind: 'logged_late', days: 29 }])
    expect(fraudFlags({ ...late, refundedOn: '2027-07-01' })).toEqual([])
    expect(fraudFlags({ ...late, refundedOn: '2027-06-30', refundedInFull: false })).toEqual([])
  })
})
