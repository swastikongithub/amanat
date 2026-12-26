import { describe, expect, it } from 'vitest'
import { readPgCsv } from '../src/domain/pgCsv.js'

const HEAD = 'name,operator,area,address,type,advertised_rent,rent_date,public_phone,google_place_id,source_url,checked_on,status'
const row = (change = {}) => Object.values({
  name: 'Test PG 1', operator: 'Test Operator', area: 'Law Gate', address: 'Test Street 1', type: 'boys', rent: '7000', rentDate: '2026-12-01',
  phone: '90000 00001', place: 'ChIJtest_place-0001', source: 'https://pg.example.test', checked: '2026-12-20', status: 'confirmed', ...change,
}).map((v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)).join(',')
const read = (...rows) => readPgCsv([HEAD, ...rows].join('\n'), { today: '2026-12-24' })

describe('reading a PG list', () => {
  it('reads a good row, with money in paise', () => {
    expect(read(row())).toEqual({
      errors: [],
      rows: [{
        row: 2, operator: 'Test Operator', source: { from: 'https://pg.example.test', checkedOn: '2026-12-20' },
        building: {
          name: 'Test PG 1', area: 'Law Gate', address: 'Test Street 1', type: 'boys', rent: 700000, rentDate: '2026-12-01',
          phone: '+919000000001', googlePlaceId: 'ChIJtest_place-0001', status: 'confirmed',
        },
      }],
    })
  })

  it('lists every error in every row, and returns no rows', () => {
    const { rows, errors } = read(row(), row({ area: '' }), row({ rent: 'seven thousand', type: 'family', checked: '2026-02-30' }), row({ name: '', status: 'open' }))
    expect(rows).toEqual([])
    expect(errors).toEqual([
      { row: 3, field: 'area', problem: 'missing' },
      { row: 4, field: 'type', problem: 'unknown', value: 'family' },
      { row: 4, field: 'advertised_rent', problem: 'not_number', value: 'seven thousand' },
      { row: 4, field: 'checked_on', problem: 'not_date', value: '2026-02-30' },
      { row: 5, field: 'name', problem: 'missing' },
      { row: 5, field: 'status', problem: 'unknown', value: 'open' },
    ])
  })

  it.each([
    'https://www.google.com/maps/place/x', 'https://maps.google.co.in/?cid=1', 'https://maps.app.goo.gl/abc', 'https://goo.gl/maps/abc',
    'https://g.page/x', 'https://www.google.co.in/search?q=pg', 'https://share.google/abc', 'http://GOOGLE.com./maps', 'https://lh3.googleusercontent.com/p/x',
    'goo.gl/maps/abc', 'maps.app.goo.gl/abc', 'www.google.com/maps', 'Seen on Google', 'g.page/test-pg',
  ])('refuses Google as a source: %s', (source) => {
    expect(read(row({ source })).errors).toEqual([{ row: 2, field: 'source_url', problem: 'google' }])
  })

  it('accepts a name that only sounds like Google', () => {
    expect(read(row({ source: 'https://notgoogle.example.test/maps' })).errors).toEqual([])
  })

  it('accepts a place ID and refuses a Google address or name in its column', () => {
    expect(read(row({ place: '' })).errors).toEqual([])
    for (const place of ['https://maps.app.goo.gl/abc', 'Test PG 1, Law Gate']) {
      expect(read(row({ place })).errors).toMatchObject([{ row: 2, field: 'google_place_id', problem: 'not_place_id' }])
    }
  })

  it('refuses a column it does not know, so ratings or reviews cannot slip in', () => {
    const { errors } = readPgCsv(`${HEAD},google_rating\n${row()},4.5`, { today: '2026-12-24' })
    expect(errors).toEqual([{ row: 1, field: 'google_rating', problem: 'unknown_column' }])
  })

  it('names the columns that are missing', () => {
    expect(readPgCsv('name,area\nTest PG 1,Law Gate', { today: '2026-12-24' }).errors.map((e) => e.field)).toEqual(['operator', 'address', 'type', 'advertised_rent', 'rent_date', 'public_phone', 'google_place_id', 'source_url', 'checked_on', 'status'])
  })

  it('reads the extra columns, and leaves blanks out', () => {
    const csv = `${HEAD},deposit,walk_minutes,meals,gate_closes,rooms,wifi,power_backup,visitors\n${row()},14000,7,Breakfast and dinner,10 pm,,,,`
    expect(readPgCsv(csv, { today: '2026-12-24' }).rows[0].building).toMatchObject({ deposit: 1400000, walkMinutes: 7, meals: 'Breakfast and dinner', gateCloses: '10 pm' })
    expect(readPgCsv(csv, { today: '2026-12-24' }).rows[0].building).not.toHaveProperty('rooms')
  })

  it('copes with what Excel does: a byte mark, CRLF, commas in rent, quotes and blank lines', () => {
    const csv = `\uFEFF${HEAD}\r\n${row({ rent: '7,000', address: 'Shop 4, Test "Market"' })}\r\n\r\n`
    expect(readPgCsv(csv, { today: '2026-12-24' }).rows[0].building).toMatchObject({ rent: 700000, address: 'Shop 4, Test "Market"' })
  })

  it('takes a PG when nobody knows yet if it is for boys or girls', () => {
    const { rows, errors } = read(row({ type: '' }))
    expect(errors).toEqual([])
    expect(rows[0].building).not.toHaveProperty('type')
  })

  it('refuses a rent of zero or below, a future check date, and a rent without its date', () => {
    expect(read(row({ rent: '0' })).errors[0]).toMatchObject({ field: 'advertised_rent' })
    expect(read(row({ rent: '-5' })).errors[0]).toMatchObject({ field: 'advertised_rent' })
    expect(read(row({ checked: '2026-12-25' })).errors).toEqual([{ row: 2, field: 'checked_on', problem: 'future', value: '2026-12-25' }])
    expect(read(row({ rentDate: '' })).errors).toEqual([{ row: 2, field: 'rent_date', problem: 'missing' }])
  })

  it('explains a file it cannot read, and an empty one', () => {
    expect(read('a,b')).toEqual({ rows: [], errors: [{ row: 2, field: null, problem: 'columns' }] })
    expect(readPgCsv('', { today: '2026-12-24' }).errors).toEqual([{ row: 1, field: null, problem: 'empty' }])
    expect(read().errors).toEqual([{ row: 1, field: null, problem: 'empty' }])
    expect(readPgCsv(`${HEAD}\n"open`, { today: '2026-12-24' }).errors[0].problem).toBe('unreadable')
  })
})
