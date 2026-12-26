import { describe, expect, it } from 'vitest'
import { aboutOf, cardWords, savedWords, sentenceOf } from './facts.js'
import i18n from './i18n.js'

const PG = { name: 'Test PG 1', type: 'boys', area: 'Law Gate', status: 'confirmed', rent: 700000, walkMinutes: 7 }
const paid = { cost: { total: 785000 } }
const words = (change, mixed) => cardWords(i18n.t, { ...PG, ...change }, mixed)

describe('the words of a card on a phone', () => {
  it('say how many got it back, then cost and walk', () => {
    expect(words({ ...paid, record: { tier: 'stars', cases: 12, full: 9 } })).toEqual(['9 of 12 got all of\u00a0it\u00a0back', '₹7,850 a month, 7\u00a0min\u00a0walk'])
    expect(words({ record: { tier: 'counts', cases: 3, full: 0 } })[0]).toBe('0 of 3 got all of\u00a0it\u00a0back')
  })
  it('never count one or two cases, and say when there is no record', () => {
    expect(words({ record: { tier: 'few' } })[0]).toBe('Not enough records yet')
    expect(words({ record: { tier: 'none' } })[0]).toBe('No records yet')
    // Ratings are switched off: the server sends no record at all.
    expect(words({})).toEqual(['No records yet', '₹7,000 a month, 7\u00a0min\u00a0walk'])
  })
  it('say which rent is only advertised, where others show what students really paid', () => {
    expect(words({}, true)[1]).toBe('₹7,000 advertised, 7\u00a0min\u00a0walk')
    expect(words(paid, true)[1]).toBe('₹7,850 a month, 7\u00a0min\u00a0walk')
  })
  it('say what nobody knows', () => {
    expect(words({ rent: undefined })[1]).toBe('Cost not known, 7\u00a0min\u00a0walk')
    expect(words({ walkMinutes: undefined })[1]).toBe('₹7,000 a month, walk not known')
    expect(words({ rent: undefined, walkMinutes: undefined })[1]).toBe('Cost and walk not known')
    expect(words({ walkMinutes: 0 })[1]).toBe('₹7,000 a month, 0\u00a0min\u00a0walk')
  })
  it('warn about a PG that may be closed or was not checked, before the cost', () => {
    expect(words({ status: 'possibly_closed', rent: undefined })[1]).toBe('May be closed. Cost not known, 7\u00a0min\u00a0walk')
    expect(words({ status: 'needs_checking' })[1]).toBe('Details not checked. ₹7,000 a month, 7\u00a0min\u00a0walk')
  })
})

describe('a PG when nobody knows if it is for boys or girls', () => {
  const open = { type: undefined, area: 'Green Valley' }
  it('says so where others say who they are for', () => {
    expect(aboutOf(i18n.t, PG)).toBe('Boys, Law Gate')
    expect(aboutOf(i18n.t, { ...PG, ...open })).toBe('Green Valley. Ask if it is for boys or girls')
  })
  it('says it on a card, and where it is when nothing else is known', () => {
    expect(words(open)[1]).toBe('₹7,000 a month, 7\u00a0min\u00a0walk. Ask if it is for boys or girls')
    expect(words({ ...open, rent: undefined, walkMinutes: undefined })[1]).toBe('Green Valley. Ask if it is for boys or girls')
  })
  it('says it aloud too', () => {
    expect(sentenceOf(i18n.t, { ...PG, ...open })).toMatch(/^Test PG 1\. Ask if it is for boys or girls\. No records yet\. /)
    expect(sentenceOf(i18n.t, PG)).not.toContain('Ask if')
  })
})

it('says from when a saved list is: the time today, the day before that', () => {
  const at = Date.parse('2026-12-25T05:12:00Z') // 10:42 in India
  expect(savedWords(i18n.t, at, true, at + 3_600_000)).toBe('No internet. This list is from 10:42 am')
  expect(savedWords(i18n.t, at, true, at + 14 * 3_600_000)).toBe('No internet. This list is from 25 December')
  expect(savedWords(i18n.t, at, false, at + 3_600_000)).toBe('Not up to date. This list is from 10:42 am')
})
