// Every number that may change lives here.
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export const AREAS = ['Law Gate', 'Green Valley']
export const PG_TYPES = ['boys', 'girls', 'co-living']
export const PG_STATUSES = ['confirmed', 'needs_checking', 'possibly_closed', 'hidden']

export const RULES = Object.freeze({
  sessionMs: 30 * DAY,
  staffSessionMs: 8 * HOUR,
  consentVersion: '2026-12-draft',
  jsonLimit: '100kb',
  csvLimit: '1mb',
  searchResults: 300,
  // How many requests one address may send in each window. Keep these high:
  // everyone on the campus Wi-Fi can share one address. Suggestions count per person.
  limits: Object.freeze({
    all: { windowMs: MINUTE, limit: 3000 },
    signin: { windowMs: 15 * MINUTE, limit: 300 },
    search: { windowMs: MINUTE, limit: 1200 },
    suggestions: { windowMs: HOUR, limit: 10 },
  }),
})
