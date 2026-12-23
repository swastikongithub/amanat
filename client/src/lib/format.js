export const inr = (paise) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

const long = { day: 'numeric', month: 'long', year: 'numeric' }

// A calendar date, "2026-12-24", has no time, so it is read and shown in UTC.
export const showDate = (date, options = long) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })

// A month, "2026-12": "December 2026", or only "December".
export const showMonth = (month) => showDate(`${month}-01`, { month: 'long', year: 'numeric' })
export const monthName = (month) => showDate(`${month}-01`, { month: 'long' })

// A moment, such as when a list was saved, is shown in Indian time.
export const showDay = (ms, options = long) => new Date(ms).toLocaleDateString('en-GB', { ...options, timeZone: 'Asia/Kolkata' })
