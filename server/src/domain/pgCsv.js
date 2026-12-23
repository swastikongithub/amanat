import { parse } from 'csv-parse/sync'
import { AREAS, PG_STATUSES, PG_TYPES } from '../config/rules.js'
import { isDate } from './dates.js'

const bad = (problem) => { throw Object.assign(new Error(problem), { problem }) }

const text = (max) => (v) => (v.length > max ? bad('too_long') : v)
const oneOf = (list) => (v) => list.find((x) => x.toLowerCase() === v.toLowerCase()) ?? bad('unknown')
const rupees = (v) => {
  const plain = v.replace(/^(₹|rs\.?)\s*/i, '').replaceAll(',', '')
  return /^\d{1,6}(\.\d{1,2})?$/.test(plain) && Number(plain) > 0 ? Math.round(Number(plain) * 100) : bad('not_number')
}
const minutes = (v) => (/^\d{1,3}$/.test(v) ? Number(v) : bad('not_number'))
const pastDate = (v, { today }) => (!isDate(v) ? bad('not_date') : v > today ? bad('future') : v)
const phone = (v) => {
  const digits = v.replace(/[\s()-]/g, '').replace(/^(\+?91(?=\d{10}$)|0)/, '')
  return /^[1-9]\d{9}$/.test(digits) ? `+91${digits}` : bad('not_phone')
}
const placeId = (v) => (/^[\w-]{16,300}$/.test(v) ? v : bad('not_place_id'))

// Google Maps may be used to find a PG, but only its place ID may be kept.
const GOOGLE = /(^|\.)(google(\.[a-z]{2,3}){0,2}|goo\.gl|g\.page|g\.co|googleusercontent\.com|ggpht\.com)$/
export function source(v) {
  const url = URL.parse(v)
  const host = url?.hostname.replace(/\.$/, '')
  if (host ? GOOGLE.test(host) && host !== 'sites.google.com' : /\bgoogle\b|\bgoo\.gl\b|\bg\.page\b/i.test(v)) bad('google')
  return text(300)(v)
}

// column in the file, name in the database, how to read it, whether it must be filled in
const COLUMNS = [
  ['name', 'name', text(120), true],
  ['operator', 'operator', text(120)],
  ['area', 'area', oneOf(AREAS), true],
  ['address', 'address', text(300)],
  ['type', 'type', oneOf(PG_TYPES), true],
  ['advertised_rent', 'rent', rupees],
  ['rent_date', 'rentDate', pastDate],
  ['public_phone', 'phone', phone],
  ['google_place_id', 'googlePlaceId', placeId],
  ['source_url', 'source', source, true],
  ['checked_on', 'checkedOn', pastDate, true],
  ['status', 'status', oneOf(PG_STATUSES), true],
]
const EXTRA = [
  ['deposit', 'deposit', rupees],
  ['walk_minutes', 'walkMinutes', minutes],
  ['meals', 'meals', text(120)],
  ['gate_closes', 'gateCloses', text(120)],
  ['rooms', 'rooms', text(120)],
  ['wifi', 'wifi', text(120)],
  ['power_backup', 'powerBackup', text(120)],
  ['visitors', 'visitors', text(120)],
]
const KNOWN = new Map([...COLUMNS, ...EXTRA].map((c) => [c[0], c]))

const fail = (...errors) => ({ rows: [], errors })

function readRow(cells, header, row, context) {
  if (cells.length !== header.length) return { errors: [{ row, field: null, problem: 'columns' }] }
  const errors = []
  const found = {}
  header.forEach((column, i) => {
    const [field, key, read, required] = KNOWN.get(column)
    const value = cells[i]
    if (!value) {
      if (required) errors.push({ row, field, problem: 'missing' })
      return
    }
    try {
      found[key] = read(value, context)
    } catch (err) {
      if (!err.problem) throw err
      errors.push({ row, field, problem: err.problem, ...(['google', 'too_long'].includes(err.problem) ? {} : { value: value.slice(0, 60) }) })
    }
  })
  const blank = (column) => !cells[header.indexOf(column)]
  if (!blank('advertised_rent') && blank('rent_date')) errors.push({ row, field: 'rent_date', problem: 'missing' })
  const { operator, source: from, checkedOn, ...building } = found
  return { errors, value: { row, operator, source: { from, checkedOn }, building } }
}

// Returns every error in the file. If there is even one, it returns no rows.
export function readPgCsv(csv, context) {
  let lines
  try {
    lines = parse(csv, { bom: true, trim: true, relax_column_count: true })
  } catch (err) {
    return fail({ row: err.lines ?? 1, field: null, problem: 'unreadable' })
  }
  const header = (lines[0] ?? []).map((h) => h.toLowerCase())
  // Blank lines are kept until here, so that row numbers match the spreadsheet.
  const filled = lines.map((cells, i) => ({ cells, row: i + 1 })).slice(1).filter(({ cells }) => cells.some(Boolean))
  if (!header.length) return fail({ row: 1, field: null, problem: 'empty' })

  const headerErrors = [
    ...header.filter((h) => !KNOWN.has(h)).map((field) => ({ row: 1, field, problem: 'unknown_column' })),
    ...header.filter((h, i) => header.indexOf(h) !== i).map((field) => ({ row: 1, field, problem: 'repeated_column' })),
    ...COLUMNS.filter(([c]) => !header.includes(c)).map(([field]) => ({ row: 1, field, problem: 'missing_column' })),
  ]
  if (headerErrors.length) return fail(...headerErrors)
  if (!filled.length) return fail({ row: 1, field: null, problem: 'empty' })

  const read = filled.map(({ cells, row }) => readRow(cells, header, row, context))
  const errors = read.flatMap((r) => r.errors)
  return errors.length ? fail(...errors) : { errors, rows: read.map((r) => r.value) }
}
