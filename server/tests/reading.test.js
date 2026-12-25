import { describe, expect, it } from 'vitest'
import { compareReading, factsOf, showsAadhaar } from '../src/domain/reading.js'

const one = (text, kind, value) => { const { found, read } = compareReading(text, [{ kind, value }])[0]; return read ? [found, read] : [found] }

describe('which facts a paper should show', () => {
  const stay = { pg: 'Test PG 1', student: 'Test Student 1', movedIn: '2026-08-04', deposit: 1400000 }
  const payment = { file: 'f1', method: 'upi', total: 785000, paidOn: '2026-09-03', payee: 'pg1@upi', transactionId: 'TX12345678' }

  it('a payment: what the student typed for the month that this file belongs to', () => {
    expect(factsOf({ id: 'f1', type: 'rent_payment' }, stay, [payment, { ...payment, file: 'f2', total: 1 }])).toEqual([
      { kind: 'paid', value: 785000 }, { kind: 'paidOn', value: '2026-09-03' }, { kind: 'payee', value: 'pg1@upi' }, { kind: 'transactionId', value: 'TX12345678' },
    ])
    expect(factsOf({ id: 'f3', type: 'rent_payment' }, stay, [payment])).toEqual([])
  })

  it('a cash receipt must name the PG, and details that were not typed are left out', () => {
    expect(factsOf({ id: 'f1', type: 'rent_payment' }, stay, [{ file: 'f1', method: 'cash', total: 700000 }])).toEqual([{ kind: 'paid', value: 700000 }, { kind: 'pg', value: 'Test PG 1' }])
  })

  it('one screenshot for two months says each fact once', () => {
    expect(factsOf({ id: 'f1', type: 'rent_payment' }, stay, [payment, payment])).toHaveLength(4)
  })

  it('papers about the stay, and nothing for chats and photos of the room', () => {
    const kinds = (type) => factsOf({ id: 'f1', type }, stay, []).map((f) => f.kind)
    expect(kinds('agreement')).toEqual(['student', 'pg', 'movedIn', 'deposit'])
    expect(kinds('police_form')).toEqual(['student', 'pg'])
    expect(kinds('deposit_receipt')).toEqual(['deposit', 'pg'])
    expect(kinds('owner_chat')).toEqual([])
    expect(kinds('room_photo')).toEqual([])
  })
})

describe('money', () => {
  it.each(['₹8,000', 'Rs 8000', 'Rs. 8,000/-', 'Rs.8000', 'Rs.8,000/-', 'रु.8000', '₹ 8,000.00', '₹८,०००', 'ਰਕਮ ₹ ੮,੦੦੦/-', '<x_0.1><y_0.2>**₹8,000**<class_Text>'])('is found in %s', (text) => {
    expect(one(text, 'paid', 800000)).toEqual(['yes'])
  })
  it.each(['₹18,000', '₹80,000', '₹8,0001', '₹8,000.50', 'ID 98000123'])('is not taken from %s', (text) => {
    expect(one(text, 'paid', 800000)[0]).not.toBe('yes')
  })
  it('keeps paise and lakhs', () => {
    expect(one('Paid ₹7,850.50', 'paid', 785050)).toEqual(['yes'])
    expect(one('₹1,20,000', 'deposit', 12000000)).toEqual(['yes'])
  })
  it('says which other amount it read, but only what stands beside a sign for money', () => {
    expect(one('Paid ₹ 38,000 on 14/7/2025, room 12', 'paid', 800000)).toEqual(['other', [3800000]])
    expect(one('room 12, phone 9000000001', 'paid', 800000)).toEqual(['no'])
  })
  it('never takes a part of a date for money', () => {
    expect(one('Date 03/08/2025', 'paid', 202500)).toEqual(['no'])
  })
})

describe('dates', () => {
  it.each(['14/7/25', '14-07-2025', '14.07.2025', '2025-07-14', '14 Jul 2025, 6:42 PM', '14th July 2025', 'July 14, 2025', '14-Jul-2025', '14 Jul 25', '14th of July 2025', '14 July\n2025', '१४/०७/२०२५', '14 जुलाई 2025', '14 ਜੁਲਾਈ 2025'])('reads %s', (text) => {
    expect(one(`Date ${text}`, 'paidOn', '2025-07-14')).toEqual(['yes'])
  })
  it('reads February with and without its dot', () => {
    for (const text of ['3 फ़रवरी 2025', '3 फरवरी 2025']) expect(one(text, 'paidOn', '2025-02-03')).toEqual(['yes'])
  })
  it('reads "Sept", and does not take the time for a year', () => {
    expect(one('3 Sept 2026', 'paidOn', '2026-09-03')).toEqual(['yes'])
    for (const text of ['14 Jul 10:42 PM', '14 Jul, 10 AM', '14 Jul 10.42']) expect(one(text, 'paidOn', '2025-07-14')).toEqual(['no'])
  })
  it('shows the other dates, earliest on the paper first, three at most', () => {
    expect(one('14/3/25', 'paidOn', '2025-07-14')).toEqual(['other', ['2025-03-14']])
    expect(one('1/1/25 2/1/25 3/1/25 4/1/25', 'movedIn', '2025-07-14')[1]).toEqual(['2025-01-01', '2025-01-02', '2025-01-03'])
  })
  it('leaves out a day that does not exist', () => {
    expect(one('31/2/2025 and 14/13/2025', 'paidOn', '2025-07-14')).toEqual(['no'])
  })
})

describe('names and accounts', () => {
  it('ignores capitals, dots and line breaks, but not a longer name', () => {
    expect(one('Signed\nN. KAUR', 'student', 'N Kaur')).toEqual(['yes'])
    expect(one('Paid to namuna.pg@ sample', 'payee', 'namuna.pg@sample')).toEqual(['yes'])
    expect(one('Test PG 11', 'pg', 'Test PG 1')).toEqual(['no'])
  })
  it('allows for a vowel sign that the reader puts on the wrong side', () => {
    expect(one('नमूना िसंह', 'payee', 'नमूना सिंह')).toEqual(['yes'])
  })
  it('a name of signs only is never found', () => {
    expect(one('anything', 'payee', '...')).toEqual(['no'])
  })
})

describe('transaction IDs', () => {
  it('are found with spaces and dashes, and only whole', () => {
    expect(one('UPI ID 5195 0001 2345', 'transactionId', '519500012345')).toEqual(['yes'])
    expect(one('Ref: tx-1234 5678', 'transactionId', 'TX12345678')).toEqual(['yes'])
    expect(one('9519500012345', 'transactionId', '519500012345')[0]).not.toBe('yes')
  })
  it('says which other ID it read, and never shows an Aadhaar number as one', () => {
    expect(one('UPI transaction ID 519500012349', 'transactionId', '519500012345')).toEqual(['other', ['519500012349']])
    const long = `Aadhaar number of the person who stays in this house from today on: 000011112222`
    for (const text of ['Aadhaar 000011112222', 'UID: 000011112222', 'UIDAI no. 000011112222', long, 'Guest, 000011112222']) expect(one(text, 'transactionId', '519500012345')).toEqual(['no'])
    for (const text of ['UTR 519500012349', 'Txn. no: 519500012349', 'Ref 519500012349']) expect(one(text, 'transactionId', '519500012345')).toEqual(['other', ['519500012349']])
  })
})

describe('an Aadhaar number on the photo', () => {
  it.each(['0000 1111 2222', '0000-1111-2222', 'Aadhaar number of the Guest: 000011112222', 'UID: 000011112222', 'Aadhaar number of the person who stays in this house from today on: 000011112222', 'आधार: ००००११११२२२२'])('is noticed: %s', (text) => {
    expect(showsAadhaar(text)).toBe(true)
  })
  it.each(['UPI transaction ID 519500012345', 'Card 0000 1111 2222 3333', 'Aadhaar XXXX XXXX 2222', ''])('is not seen in: %s', (text) => {
    expect(showsAadhaar(text)).toBe(false)
  })
  it('the ID that the student typed is not one', () => {
    expect(showsAadhaar('5195 0001 2345', ['TX1', '519500012345'])).toBe(false)
  })
})

it('reads to the end of five full pages', () => {
  expect(one(`${'<x_0.123><y_0.456>word '.repeat(1500)} Deposit ₹8,000`, 'deposit', 800000)).toEqual(['yes'])
})

it('stays quick on long and strange text', () => {
  const start = Date.now()
  for (const text of ['1 '.repeat(20_000), '1,111'.repeat(10_000), 'aadhaar '.repeat(10_000), '0000 '.repeat(20_000)]) {
    compareReading(text, [{ kind: 'paid', value: 100 }, { kind: 'paidOn', value: '2025-07-14' }, { kind: 'transactionId', value: '1'.repeat(40) }])
    showsAadhaar(text)
  }
  expect(Date.now() - start).toBeLessThan(1500)
})
