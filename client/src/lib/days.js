// Calendar dates are plain text, "2026-12-24". See server/src/domain/dates.js.
const DAY = 86_400_000
const utc = (date) => Date.parse(`${date}T00:00:00Z`)

export const addDays = (date, days) => new Date(utc(date) + days * DAY).toISOString().slice(0, 10)
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / DAY)
// Every month from one date to another, newest first: ["2026-12", "2026-11"].
export function monthsBetween(from, to) {
  const months = []
  let [year, month] = to.split('-').map(Number)
  for (;;) {
    const name = `${year}-${String(month).padStart(2, '0')}`
    if (name < from.slice(0, 7)) return months
    months.push(name)
    month -= 1
    if (!month) { month = 12; year -= 1 }
  }
}

export const todayInIndia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
