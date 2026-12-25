import { isDate } from './dates.js'

// What a machine read on a photo, beside what the student typed. It misreads and leaves things out,
// so this only says where a person should look. It never decides, and nothing that decides may use it.

const MOST = 3
const LONGEST = 60_000

// The facts that a paper of this kind should show. stay: { pg, student, movedIn, deposit }.
export function factsOf(file, stay, payments) {
  const { pg, student, movedIn, deposit } = stay
  const about = {
    rent_payment: () => payments.filter((p) => String(p.file) === String(file.id))
      .flatMap((p) => Object.entries({ paid: p.total, paidOn: p.paidOn, payee: p.payee, transactionId: p.transactionId, pg: p.method === 'cash' ? pg : undefined })),
    agreement: () => Object.entries({ student, pg, movedIn, deposit }),
    police_form: () => Object.entries({ student, pg }),
    deposit_receipt: () => Object.entries({ deposit, pg }),
  }[file.type]?.() ?? []
  const facts = about.filter(([, value]) => value).map(([kind, value]) => ({ kind, value }))
  return facts.filter((f, i) => facts.findIndex((x) => x.kind === f.kind && x.value === f.value) === i)
}

// Without the marks of the reader, with the digits 0 to 9, in small letters. The dot below a letter, as in फ़, is often not written.
const plain = (text) => String(text).slice(0, LONGEST).normalize('NFC').replace(/<[^<>]*>/g, ' ').replace(/[*#\\\u093c\u0a3c]/g, '')
  .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966).replace(/[੦-੯]/g, (d) => d.charCodeAt(0) - 0xa66).toLowerCase()

// Only letters and digits. The short i of Hindi and Punjabi is left out: it stands before its letter, and the reader often moves it.
const letters = (text) => plain(text).replace(/[िਿ]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()

// "jul", "july", "जुलाई" and "ਜੁਲਾਈ" are all 7.
const MONTHS = new Map(['en', 'hi', 'pa'].flatMap((language) => ['long', 'short'].flatMap((month) => {
  const show = new Intl.DateTimeFormat(language, { month, timeZone: 'UTC' })
  return Array.from({ length: 12 }, (_, i) => [plain(show.format(new Date(Date.UTC(2025, i, 1)))), i + 1])
})).concat([['sept', 9]]))
const names = [...MONTHS.keys()].sort((a, b) => b.length - a.length).join('|')
const DATES = [
  [/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g, (m) => [m[1], m[2], m[3]]],
  [/(?<!\d)(\d{1,2}) ?[/.-] ?(\d{1,2}) ?[/.-] ?(\d{4}|\d{2})(?!\d)/g, (m) => [m[3], m[2], m[1]]],
  // A year of two digits must not be the time of day, as in "14 Jul 10:42".
  [new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?[\\s-]?(?:of\\s)?(${names})[.,]?[\\s-]?(\\d{4}(?!\\d)|\\d{2}(?![:.]?\\d| ?[ap]\\.?m))`, 'g'), (m) => [m[3], MONTHS.get(m[2]), m[1]]],
  [new RegExp(`(${names})\\.? ?(\\d{1,2})(?:st|nd|rd|th)?,? ?(\\d{4})(?!\\d)`, 'g'), (m) => [m[3], MONTHS.get(m[1]), m[2]]],
]
const datesIn = (text) => DATES.flatMap(([pattern, parts]) => [...text.matchAll(pattern)].map((m) => {
  const [year, month, day] = parts(m).map(String)
  return { at: m.index, date: `${year.padStart(4, '20')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` }
})).filter((d) => isDate(d.date)).sort((a, b) => a.at - b.at).map((d) => d.date)

// The dot of "Rs.8000" may stand before an amount, the one of "8,000.50" not.
const AMOUNT = /(?<![\d,]|\d\.)(\d{1,3}(?:,\d{2,3})+|\d+)(\.\d{2})?(?![,.]?\d)/g
const MONEY_BEFORE = /(₹|rs\.?|inr|रु\.?|रुपये|ਰੁ\.?|ਰੁਪਏ) ?$/
function amountsIn(text) {
  const rest = DATES.reduce((t, [pattern]) => t.replace(pattern, ' '), text)
  return [...rest.matchAll(AMOUNT)].map((m) => ({
    paise: Math.round(Number(m[1].replace(/,/g, '') + (m[2] ?? '')) * 100),
    money: MONEY_BEFORE.test(rest.slice(Math.max(0, m.index - 8), m.index)) || rest.startsWith('/-', m.index + m[0].length),
  }))
}

const GROUPED = /(?<!\d[ -]?)\d{4}([ -])\d{4}\1\d{4}(?![ -]?\d)/g
const NAMED = /(?:aadhaa?r|(?<![a-z])uid(?:ai)?(?![a-z])|आधार|ਆਧਾਰ)\D{0,80}\d{12}(?!\d)/g
// Twelve digits alone may be an Aadhaar number, so they are shown as an ID only behind one of these words.
const PAYMENT = /(?:upi|utr|rrn|ref|txn|trans|यूपीआई|ਯੂਪੀਆਈ)\D{0,40}$/
const digits = (text) => text.replace(/\D/g, '')

const answer = (yes, others) => (yes ? { found: 'yes' } : others.length ? { found: 'other', read: [...new Set(others)].slice(0, MOST) } : { found: 'no' })
const money = (text, value) => { const all = amountsIn(text); return answer(all.some((a) => a.paise === value), all.filter((a) => a.money).map((a) => a.paise)) }
const date = (text, value) => { const all = datesIn(text); return answer(all.includes(value), all) }
const words = (text, value) => { const name = letters(value); return answer(name && ` ${letters(text)} `.includes(` ${name} `), []) }
function number(text, value) {
  const whole = new RegExp(`(?<![a-z0-9])${[...value.toLowerCase().replace(/[^a-z0-9]/g, '')].join('[ -]?')}(?![a-z0-9])`)
  const rest = text.replace(NAMED, ' ')
  const others = [...rest.matchAll(/(?<![a-z0-9])[a-z]{0,6}\d{12,22}(?![a-z0-9])/g)].filter((m) => !/^\d{12}$/.test(m[0]) || PAYMENT.test(rest.slice(Math.max(0, m.index - 60), m.index)))
  return answer(whole.test(text), others.map((m) => m[0].toUpperCase()))
}
const LOOK = { paid: money, deposit: money, paidOn: date, movedIn: date, payee: words, pg: words, student: words, transactionId: number }

// Each fact with "yes", "other" and what it read in its place, or "no".
export function compareReading(text, facts) {
  const read = plain(text)
  return facts.map((f) => ({ ...f, ...LOOK[f.kind](read, f.value) }))
}

// Twelve digits in three groups, or behind the word Aadhaar. A UPI transaction ID has twelve digits too.
export function showsAadhaar(text, transactionIds = []) {
  const read = plain(text)
  return [...(read.match(GROUPED) ?? []), ...(read.match(NAMED) ?? [])].some((n) => !transactionIds.includes(digits(n)))
}
