import { describe, expect, it } from 'vitest'
import i18n from './i18n.js'
import { moments } from './moments.js'

const t = i18n.t.bind(i18n)
const areas = ['room', 'wall', 'bed', 'desk', 'cupboard'].map((area) => ({ type: 'room_photo', area }))
const empty = { state: 'active', cuts: [], checks: [], refunds: [], sent: [] }
const base = { movedIn: '2026-08-04', deposit: 1400000, depositHow: 'upi', refundDays: 30, noticeDays: 30, finished: true, step: 5, pg: { name: 'Test PG' }, files: areas, payments: [] }
const paid = (...months) => months.map((month) => ({ month, total: 785000 }))
const now = (today, stay, c) => { const m = moments({ ...base, ...stay, case: { ...empty, ...c } }, today, t); return { at: m.at, ...m.list[m.at], all: m } }
const left = { movedOutOn: '2027-05-31', dueOn: '2027-06-30', owed: 1400000, returned: 0, state: 'moved_out' }

describe('where a stay is on the line', () => {
  it.each([
    ['the first day', '2026-08-04', { files: [] }, {}, 0, 'You paid it today'],
    ['living there', '2026-12-23', { payments: paid('2026-11', '2026-10', '2026-09', '2026-08') }, {}, 1, 'Held for 141 days'],
    ['moved out', '2027-06-10', {}, left, 3, 'You moved out'],
    ['the due day', '2027-06-30', {}, { ...left, state: 'refund_due' }, 4, 'Due back today'],
    ['three days late', '2027-07-03', {}, { ...left, state: 'refund_due' }, 5, '3 days late'],
    ['part back before the due date', '2027-06-10', {}, { ...left, state: 'refunded_part', returned: 500000 }, 3, 'You moved out'],
    ['part back, and late', '2027-07-03', {}, { ...left, state: 'refunded_part', returned: 500000 }, 5, '3 days late'],
    ['all back', '2027-07-10', {}, { ...left, state: 'refunded_full', returned: 1400000, fullOn: '2027-07-05', onTime: false }, 6, 'It came back'],
    ['nothing owed', '2027-06-01', {}, { ...left, state: 'refunded_full', owed: 0 }, 6, 'Nothing is owed'],
  ])('%s', (_, today, stay, c, at, title) => expect(now(today, stay, c)).toMatchObject({ at, title }))
})

it('never leaves a hole or an unknown word in any text, in any state', () => {
  const states = [
    ['2026-08-01', { files: [] }, {}], ['2026-08-04', { finished: false }, {}], ['2026-12-23', {}, {}], ['2026-12-23', { payments: paid('2026-12') }, { leaveOn: '2027-05-31', noticeBy: '2027-05-01' }],
    ['2027-05-02', { payments: paid('2027-05') }, { leaveOn: '2027-05-31', noticeBy: '2027-05-01', noticeOn: '2027-04-28', state: 'notice_given' }],
    ['2027-06-10', {}, left], ['2027-06-30', {}, left], ['2027-07-03', {}, { ...left, state: 'refund_due', sent: [{ type: 'demand', on: '2027-07-01' }] }], ['2027-09-03', {}, { ...left, noticeOn: '2027-04-28', state: 'not_refunded' }],
    ['2027-07-03', {}, { ...left, state: 'refunded_part', returned: 500000 }], ['2027-07-10', {}, { ...left, state: 'refunded_full', returned: 1400000, fullOn: '2027-06-20', onTime: true }],
  ]
  for (const [today, stay, c] of states) {
    const { all } = now(today, stay, c)
    const text = JSON.stringify([all.list, all.steps, all.proof])
    expect(text, today).not.toMatch(/\{\{|undefined|NaN|Invalid|deposit\.\w|null/)
    expect(all.list).toHaveLength(7)
    expect(all.list.every((m) => m.title && m.text && m.date), today).toBe(true)
  }
})

it('puts late in words, and part of the money too', () => {
  expect(now('2027-07-01', {}, { ...left, state: 'refund_due' })).toMatchObject({ title: '1 day late', sheet: 'ask', more: { to: '/me/refund' } })
  expect(now('2027-07-03', {}, { ...left, state: 'refunded_part', returned: 500000 }).text).toBe('₹5,000 came back. ₹9,000 is still owed.')
})
