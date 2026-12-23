// A calendar date is plain text, "2026-12-24", so no time zone can ever move it.
const DAY = 86_400_000
const utc = (date) => Date.parse(`${date}T00:00:00Z`)
const text = (ms) => new Date(ms).toISOString().slice(0, 10)

export const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(utc(value)) && text(utc(value)) === value

export const addDays = (date, days) => text(utc(date) + days * DAY)
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / DAY)

// Today in India, whatever clock the server uses.
export const todayInIndia = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
