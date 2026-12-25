import { describe, expect, it } from 'vitest'
import i18n from './i18n.js'
import { moments } from './moments.js'

const t = i18n.t.bind(i18n)
const areas = ['room', 'wall', 'bed', 'desk', 'cupboard'].map((area) => ({ type: 'room_photo', area }))
const empty = { state: 'active', cuts: [], checks: [], refunds: [], sent: [] }
const base = { movedIn: '2026-08-04', deposit: 1400000, depositHow: 'upi', refundDays: 30, noticeDays: 30, finished: true, step: 5, pg: { name: 'Test PG' }, files: areas, payments: [] }
const paid = (...months) => months.map((month) => ({ month, total: 785000 }))
const now = (today, stay, c) => { const m = moments({ ...base, ...stay, case: { ...empty, ...c } }, today, t, 7); return { at: m.at, ...m.now, all: m } }
const left = { movedOutOn: '2027-05-31', dueOn: '2027-06-30', owed: 1400000, returned: 0, state: 'moved_out' }

describe('what the sky says', () => {
  it.each([
    ['the first day', '2026-08-04', { files: [] }, {}, 0, '₹14,000', 'You paid it today. Next, take photos of your room, before you unpack.', 'They have it'],
    ['before the first day', '2026-08-01', {}, {}, 0, '₹14,000', 'You move in on 4 August. Your record is complete.', 'They have it'],
    ['every month saved', '2026-12-23', { payments: paid('2026-12', '2026-11', '2026-10', '2026-09', '2026-08') }, {}, 1, '₹14,000', 'They have it. 5 months of rent saved.', 'They have it'],
    ['this month is next', '2026-12-23', { payments: paid('2026-11', '2026-10', '2026-09', '2026-08') }, {}, 1, '₹14,000', 'They have it. 4 months of rent saved, December is next.', 'They have it'],
    ['an earlier month is missing', '2026-12-23', { payments: paid('2026-12', '2026-10', '2026-09') }, {}, 1, '₹14,000', 'They have it. 3 months of rent saved, 2 missing.', 'They have it'],
    ['the last day is known', '2026-12-23', { payments: paid('2026-11', '2026-10', '2026-09', '2026-08') }, { leaveOn: '2027-01-31', noticeBy: '2027-01-01' }, 1, '₹14,000', 'They have it. 4 months of rent saved, 2 to go.', 'They have it'],
    ['no rent yet', '2026-09-23', {}, {}, 1, '₹14,000', 'They have it. No rent is saved yet.', 'They have it'],
    ['moved out', '2027-06-10', {}, left, 3, '₹14,000', 'They have 20 days left to return it.', 'Due back on 30 June'],
    ['the due day', '2027-06-30', {}, { ...left, state: 'refund_due' }, 4, '₹14,000', 'It is due back today.', 'It is due back today'],
    ['three days late', '2027-07-03', {}, { ...left, state: 'refund_due' }, 5, '3 days', 'late. They still have your ₹14,000.', '3 days late'],
    ['part back before the due date', '2027-06-29', {}, { ...left, state: 'refunded_part', returned: 500000 }, 3, '₹9,000', 'They have 1 day left to return it. ₹5,000 came back already.', 'Due back on 30 June'],
    ['part back, and late', '2027-07-01', {}, { ...left, state: 'refunded_part', returned: 500000 }, 5, '1 day', 'late. ₹5,000 came back, they still have ₹9,000.', '1 day late'],
    ['all back', '2027-07-10', {}, { ...left, state: 'refunded_full', returned: 1400000, fullOn: '2027-07-05', onTime: false }, 6, '₹14,000', 'It came back. All of it.', 'It came back'],
    ['back, less a cut', '2027-07-10', {}, { ...left, state: 'refunded_full', owed: 1350000, returned: 1350000, fullOn: '2027-06-20', onTime: true }, 6, '₹13,500', 'It came back, less the cuts you accepted.', 'It came back'],
    ['nothing owed', '2027-06-01', {}, { ...left, state: 'refunded_full', owed: 0 }, 6, '₹14,000', 'Nothing is owed. You accepted cuts for all of it.', 'Nothing is owed'],
  ])('%s', (_, today, stay, c, at, big, text, title) => expect(now(today, stay, c)).toMatchObject({ at, big, text, title }))
})

describe('the one thing to do', () => {
  const lived = paid('2026-12', '2026-11', '2026-10', '2026-09', '2026-08')
  it.each([
    ['save this month first', { payments: paid('2026-11') }, {}, { sheet: 'rent', button: 'Save December’s rent' }],
    ['then the months before', { payments: paid('2026-12') }, {}, { to: '/me/rent' }],
    ['then the photos', { payments: lived, files: [] }, {}, { to: '/me/photos' }],
    ['then the leaving date', { payments: lived }, {}, { to: '/me/leaving' }],
    ['after the notice, the last day', { payments: lived }, { leaveOn: '2027-01-20', noticeOn: '2026-12-20' }, { to: '/me/last-day' }],
  ])('%s', (_, stay, c, want) => expect(now('2026-12-23', stay, c)).toMatchObject(want))
  it('late: ask in writing, and once that is done, every step', () => {
    const asked = { ...left, state: 'refund_due', sent: [{ type: 'demand', on: '2027-07-02' }] }
    expect(now('2027-07-03', {}, { ...left, state: 'refund_due' })).toMatchObject({ sheet: 'ask', button: 'Ask for it in writing' })
    expect(now('2027-07-03', {}, asked)).toMatchObject({ to: '/me/refund' })
    const texts = (today) => now(today, {}, asked).all.next.map((n) => n.text)
    expect(texts('2027-07-03').slice(0, 2)).toEqual(['You sent it on 2 July.', 'This opens on 10 July if they have not paid.'])
    expect(texts('2027-07-10')[1]).toBe('They have not paid. You can send it now.')
  })
  it('only a late deposit has a list of things to do', () => expect(now('2027-06-10', {}, left).all.next).toEqual([]))
})

it('promises an email only to someone who wants it', () => {
  const due = (remind) => moments({ ...base, case: empty }, '2026-12-23', t, remind).steps.at(-1).text
  expect(due(7)).toBe('We remind you 7 days before')
  expect(due(false)).not.toContain('remind')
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
    const text = JSON.stringify([all.list, all.now, all.steps, all.next, all.proof])
    expect(text, today).not.toMatch(/\{\{|undefined|NaN|Invalid|deposit\.\w|null/)
    expect(all.list).toHaveLength(7)
    expect(all.list.every((m) => m.text && m.date), today).toBe(true)
  }
})
