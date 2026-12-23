// Calendar dates are plain text, "2026-12-24". See server/src/domain/dates.js.
const DAY = 86_400_000
const utc = (date) => Date.parse(`${date}T00:00:00Z`)

export const addDays = (date, days) => new Date(utc(date) + days * DAY).toISOString().slice(0, 10)
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / DAY)
export const todayInIndia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
