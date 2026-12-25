import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { remindersOn } from '../src/domain/reminders.js'
import { signIn, testApp, useDb } from './helpers.js'

useDb()

const all = { rent: true, notice: true, refund: true }
const stay = { id: 's1', movedIn: '2026-08-20', noticeDays: 30, finished: true, months: ['2026-08', '2026-09'] }
const on = (today, change, wants = all) => remindersOn({ stay: { ...stay, ...change }, wants, today }).map((r) => r.key)

describe('rent, on the 5th', () => {
  it('reminds only when this month is not saved', () => {
    expect(on('2026-10-05')).toEqual(['s1:rent:2026-10'])
    expect(on('2026-10-04')).toEqual([])
    expect(on('2026-10-05', { months: ['2026-10'] })).toEqual([])
  })

  it('stays quiet before moving in, after moving out, and for a half-done record', () => {
    expect(on('2026-08-05')).toEqual([])
    expect(on('2027-06-05', { movedOutOn: '2027-05-31', dueOn: '2027-07-20' })).toEqual([])
    expect(on('2026-10-05', { finished: false })).toEqual([])
  })
})

describe('leaving', () => {
  const leaving = { leaveOn: '2027-05-31', months: ['2027-04', '2027-05'] }
  it('reminds 7 days before the last day to give notice, and on that day', () => {
    expect(on('2027-04-24', leaving)).toEqual(['s1:notice_soon:2027-05-01'])
    expect(on('2027-05-01', leaving)).toEqual(['s1:notice_today:2027-05-01'])
  })
  it('stops once notice is given, and then reminds 7 days before the last day', () => {
    expect(on('2027-05-01', { ...leaving, noticeOn: '2027-04-28' })).toEqual([])
    expect(on('2027-05-24', { ...leaving, noticeOn: '2027-04-28' })).toEqual(['s1:last_day:2027-05-31'])
  })
})

describe('the refund', () => {
  const left = { movedOutOn: '2027-05-31', dueOn: '2027-06-30', open: true }
  it.each([
    ['2027-06-23', ['s1:refund_soon:2027-06-30']],
    ['2027-06-30', ['s1:refund_today:2027-06-30']],
    ['2027-07-01', ['s1:refund_late:2027-07-01']],
    ['2027-07-02', []],
  ])('on %s sends %j', (today, keys) => expect(on(today, left)).toEqual(keys))

  it('reminds 6, 3 and 1 months before the two-year date', () => {
    expect(on('2028-12-30', left)).toEqual(['s1:limit:2028-12-30'])
    expect(on('2029-03-30', left)).toEqual(['s1:limit:2029-03-30'])
    expect(on('2029-05-30', left)).toEqual(['s1:limit:2029-05-30'])
  })

  it('stops when all of it came back', () => {
    for (const day of ['2027-06-23', '2027-06-30', '2027-07-01', '2028-12-30']) expect(on(day, { ...left, open: false })).toEqual([])
  })
})

it('sends only what the student asked for', () => {
  expect(on('2026-10-05', {}, { ...all, rent: false })).toEqual([])
  expect(on('2027-07-01', { movedOutOn: '2027-05-31', dueOn: '2027-06-30', open: true }, { ...all, refund: false })).toEqual([])
})

it('tells the page of settings the same days, so that nobody types them twice', async () => {
  const app = testApp()
  const rules = { rentDay: 5, daysBefore: 7, keepMonths: 24 }
  expect([Number(RULES.rentReminderDay), RULES.remindDaysBefore, RULES.keepProofMonths]).toEqual(Object.values(rules))
  expect((await request(app).get('/api/me')).body.rules).toEqual(rules)
  expect((await (await signIn(app, 'student1')).get('/api/me')).body.rules).toEqual(rules)
})
