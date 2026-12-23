// The places that a message may use. Everything else in it is fixed text that a lawyer has approved.
export const PLACES = ['pg', 'deposit', 'owed', 'moved_in', 'last_day', 'due', 'reply_by', 'notice_days']
const PLACE = /\{\{\s*(\w+)\s*\}\}/g

export const checkTemplate = (text) => [...text.matchAll(PLACE)].map((m) => m[1]).filter((name) => !PLACES.includes(name))

export const fillTemplate = (text, facts) => text.replace(PLACE, (_, name) => {
  if (facts[name] === undefined) throw new Error(`The message needs "${name}".`)
  return facts[name]
})

// The newest version that a lawyer approved, or null.
export const usable = (versions) => versions.filter((v) => v.approvedOn).sort((a, b) => b.version - a.version)[0] ?? null
