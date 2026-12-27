// Every number that may change lives here.
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const MB = 1024 * 1024

export const AREAS = ['Law Gate', 'Green Valley']
export const PG_TYPES = ['boys', 'girls', 'co-living']
export const PG_STATUSES = ['confirmed', 'needs_checking', 'possibly_closed', 'hidden']

export const BACKGROUNDS = ['By date', 'Dusk', 'Night', 'Dawn', 'Teal', 'Plum', 'Slate', 'My colours']
export const PROOF_TYPES = ['agreement', 'deposit_receipt', 'rent_payment', 'police_form', 'owner_chat', 'room_photo']
export const ROOM_AREAS = ['room', 'wall', 'bed', 'desk', 'cupboard', 'other']
export const PAID_BY = ['upi', 'bank', 'cash']
export const PROMISES = ['meals', 'wifi', 'laundry', 'power_backup', 'cleaning']

export const RULES = Object.freeze({
  sessionMs: 30 * DAY,
  staffSessionMs: 8 * HOUR,
  signInWindows: 5, // sign-ins that one browser can have open at once
  sameAccountMs: 10 * 60_000, // how long a new student may take for the two questions without choosing the Google account again
  // The words of the second step of signing in. Give this a new value with every change to them. "draft" stays until a lawyer has approved them.
  consentVersion: '2026-12-draft-2',
  jsonLimit: '100kb',
  csvLimit: '1mb',
  searchResults: 300,
  fileBytes: 10 * MB,
  // Files arrive in parts this big at most, so that a dropped connection loses little.
  partBytes: 1 * MB,
  linkMs: 5 * MINUTE,
  // A deleted file can be brought back for this long. After that it is gone for good.
  undoMs: DAY,
  // Files of a closed case. A lawyer must confirm this period.
  keepProofMonths: 24,
  // Proving a stay
  monthsNeeded: 2,
  payeeSeenInStays: 3,
  loggedLateDays: 30,
  // Leaving and refunds. The two 30s are our own defaults, not a law.
  refundDays: 30,
  noticeDays: 30,
  notRefundedAfterDays: 30,
  replyDays: 7,
  complaintYears: 2,
  // The deposit rating. Change `rulesVersion` with any of these.
  rulesVersion: '1',
  points: Object.freeze({ full: 100, late: 70 }),
  ratingMonths: 24,
  casesForCounts: 3,
  casesForStars: 5,
  casesForFullStars: 10,
  trackedDays: 30,
  // The list of PGs works out review scores at most this often.
  scoresMs: 30_000,
  // Reviews and costs show a number only from this many students on
  reviewsForScore: 3,
  studentsForCost: 3,
  // Checking a case
  ownerDays: 7,
  // The code from our call: how long it works, and how many wrong tries.
  ownerCodeMs: 24 * HOUR,
  ownerCodeTries: 5,
  peopleForHardCases: 2,
  logLines: 100,
  // Reading a photo by computer: how long one may take, with the time to start, and how long its text stays in memory.
  readMs: MINUTE,
  // Of a PDF it reads this many pages at most. Each takes about 2 seconds.
  readPages: 5,
  readingKeptMs: HOUR,
  // Emails
  remindDaysBefore: 7,
  rentReminderDay: '05',
  limitReminderMonths: [6, 3, 1],
  emailAttempts: 5,
  // A copy of the database is made every day and kept this long. The privacy page says "about two weeks".
  keepBackupDays: 14,
  pdfsAtOnce: 2,
  earliestStay: '2015-01-01',
  daysAhead: 180,
  // How many requests one address may send in each window. Keep these high:
  // everyone on the campus Wi-Fi can share one address. Suggestions count per person.
  limits: Object.freeze({
    all: { windowMs: MINUTE, limit: 3000 },
    signin: { windowMs: 15 * MINUTE, limit: 300 },
    search: { windowMs: MINUTE, limit: 1200 },
    suggestions: { windowMs: HOUR, limit: 10 },
    uploads: { windowMs: HOUR, limit: 120 },
    pdfs: { windowMs: HOUR, limit: 20 },
    questions: { windowMs: HOUR, limit: 20 },
    claims: { windowMs: 24 * HOUR, limit: 10 },
    reports: { windowMs: HOUR, limit: 60 },
  }),
})
