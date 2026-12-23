import en from '../../../client/src/i18n/en.json' with { type: 'json' }

// The same words file as the site. Used for emails and the case file.
export function words(key, values = {}) {
  const text = key.split('.').reduce((part, k) => part?.[k], en)
  if (typeof text !== 'string') throw new Error(`There are no words for "${key}".`)
  return text.replace(/\{\{(\w+)\}\}/g, (_, name) => values[name])
}

const long = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }
export const showDate = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', long)
export const showMonth = (month) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export const inr = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`
