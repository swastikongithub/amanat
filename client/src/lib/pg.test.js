import i18next from 'i18next'
import { beforeAll, describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import { mealsOf, quickFactsOf, rowsOf, rulesOf, sayPanes } from './pg.js'
import { panesOf } from './light.js'

let t
beforeAll(async () => { t = await i18next.createInstance().init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false } }) })

const line = (paid, back, days) => ({ year: '2026', paid: paid * 100, back: back * 100, ...(days !== undefined && { days }) })
const record = {
  cases: 6, onTime: 2, late: 1, part: 1, none: 2, full: 3,
  lines: [line(14000, 14000, 0), line(14000, 14000, 20), line(14000, 14000, 1), line(14000, 7000), line(14000, 0), line(8000, 0)],
  parts: [0.5],
}
const facts = { meals: 'Breakfast and dinner', gateCloses: '10 pm', rooms: '2 or 3 sharing', wifi: 'Included', powerBackup: 'Inverter', visitors: undefined }
const pg = { type: 'boys', area: 'Law Gate', walkMinutes: 7, gateCloses: '10 pm', deposit: 1400000, facts, earlierNames: [] }

describe('the rows of the sheet with all deposits', () => {
  it('say what came back and when, and then what was paid and in which year', () => {
    expect(rowsOf(t, record).map(({ title, text }) => [title, text])).toEqual([
      ['₹14,000 back by the last day', 'Paid ₹14,000, left in 2026'],
      ['₹14,000 back after 20 days', 'Paid ₹14,000, left in 2026'],
      ['₹14,000 back after 1 day', 'Paid ₹14,000, left in 2026'],
      ['₹7,000 of ₹14,000 came back', 'Left in 2026'],
      ['None of ₹14,000 came back', 'Left in 2026'],
      ['None of ₹8,000 came back', 'Left in 2026'],
    ])
  })

  it('carry the light of their pane', () => {
    expect(rowsOf(t, record).map(({ kind, fill }) => [kind, fill])).toEqual([['onTime', 1], ['onTime', 1], ['late', 1], ['part', 0.5], ['none', 0], ['none', 0]])
  })

  it('do not exist below 5 cases, and not without a record', () => {
    expect(rowsOf(t, { cases: 4, onTime: 3, late: 0, part: 0, none: 1, full: 3 })).toBeNull()
    expect(rowsOf(t, undefined)).toBeNull()
  })
})

describe('what a pane says when it is touched', () => {
  it('is its student', () => {
    const say = sayPanes(t, record, panesOf(record))
    expect(say(1)).toEqual(['₹14,000 back after 20 days', 'This student left in 2026'])
    expect(say(5)).toEqual(['None of ₹8,000 came back', 'This student left in 2026'])
  })

  it('is its whole kind when there are more students than panes', () => {
    const many = { cases: 30, onTime: 28, late: 2, part: 0, none: 0, full: 30, lines: Array.from({ length: 30 }, () => line(100, 100, 5)), parts: [] }
    expect(sayPanes(t, many, panesOf(many))(0)).toEqual(['28 of 30 got it all back on time', 'The lights show 30 students'])
  })

  it('is nothing below 5 cases', () => expect(sayPanes(t, { cases: 3, onTime: 3, late: 0, part: 0, none: 0 }, [])).toBeNull())
})

describe('the four facts of a PG without records', () => {
  it('are the walk, the gate, who it is for and the meals', () => {
    expect(quickFactsOf(t, pg)).toEqual([
      ['walk', '7 minutes', 'walk to LPU'], ['gate', '10 pm', 'gate closes'], ['who', 'Boys', '2 or 3 sharing'], ['meals', 'Two meals', 'breakfast, dinner'],
    ])
  })

  it('leave out what nobody knows, and say the deposit where there is room', () => {
    expect(quickFactsOf(t, { ...pg, walkMinutes: undefined, gateCloses: undefined, facts: {} })).toEqual([['who', 'Boys', 'in Law Gate'], ['deposit', '₹14,000', 'deposit']])
    expect(quickFactsOf(t, { ...pg, deposit: undefined, walkMinutes: 0, gateCloses: undefined, facts: {} })).toEqual([['walk', '0 minutes', 'walk to LPU'], ['who', 'Boys', 'in Law Gate']])
  })

  it('say where it is, and what to ask, while nobody knows who it is for', () => {
    expect(quickFactsOf(t, { type: undefined, area: 'Green Valley', facts: {}, earlierNames: [] })).toEqual([['area', 'Green Valley', 'near LPU'], ['who', 'Boys or girls?', 'ask the PG']])
  })

  it('keep a long answer for the list of all facts, where it has room', () => {
    const long = { ...pg, gateCloses: '10 pm on weekdays, 11 pm on Saturday', facts: { ...facts, rooms: '2 sharing on the first floor, 3 sharing above it' } }
    expect(quickFactsOf(t, long).map(([key, , meaning]) => [key, meaning])).toEqual([['walk', 'walk to LPU'], ['who', 'in Law Gate'], ['meals', 'breakfast, dinner'], ['deposit', 'deposit']])
  })

  it('wait for the facts that a list does not have', () => expect(quickFactsOf(t, { ...pg, facts: undefined, deposit: undefined }).at(-1)).toEqual(['who', 'Boys', undefined]))
})

describe('the meals in two short lines', () => {
  it('count what is named', () => {
    expect(mealsOf(t, 'Breakfast, lunch and dinner')).toEqual(['Three meals', 'breakfast, lunch, dinner'])
    expect(mealsOf(t, 'Dinner')).toEqual(['One meal', 'dinner'])
  })

  it('never guess: any other word is kept as it was said', () => {
    expect(mealsOf(t, 'Dinner only')).toEqual(['Meals', 'Dinner only'])
    expect(mealsOf(t, 'No dinner on Sunday')).toEqual(['Meals', 'No dinner on Sunday'])
    expect(mealsOf(t, 'Two meals')).toEqual(['Meals', 'Two meals'])
  })
})

describe('all facts of a PG', () => {
  it('begin with the address, where we know it', () => {
    expect(rulesOf(t, { ...pg, address: 'Test Street 1' })[0]).toEqual(['address', 'Address', 'Test Street 1'])
    expect(rulesOf(t, pg)[0][0]).toBe('gateCloses')
  })

  it('say what is not known, and who runs it', () => {
    const all = rulesOf(t, { ...pg, operator: { id: 'a1', name: 'Test Operator A' }, record: {}, earlierNames: ['Test Old Name'] })
    expect(all.map(([, name, value]) => [name, value])).toEqual([
      ['Gate closes', '10 pm'], ['Meals', 'Breakfast and dinner'], ['Rooms', '2 or 3 sharing'], ['Wi-Fi', 'Included'], ['Power backup', 'Inverter'],
      ['Visitors', null], ['Run by', 'Test Operator A'], ['Photos', 'None yet'], ['Earlier name', 'Test Old Name'],
    ])
  })
})
