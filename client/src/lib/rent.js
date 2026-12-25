import { monthsBetween } from './days.js'

export const WAYS = ['upi', 'bank', 'cash']

// The months of rent to save, newest first: up to today, or to the month of the last day. A later month that is saved already stays.
export function rentMonths({ movedIn, payments, case: { movedOutOn } }, today) {
  const months = monthsBetween(movedIn, movedOutOn ?? today)
  return [...payments.map((p) => p.month).filter((month) => !months.length || month > months[0]), ...months]
}

// Can a month be copied from this one? A checker needs to know how it was paid, and to whom unless it was in cash. Nobody may guess that.
export const tellsHow = (payment) => !!payment && (payment.method === 'cash' || !!payment.payee)

// What puts a month back as it was: its old payment, or nothing. A screenshot that was deleted meanwhile cannot come back with it.
export function asBefore(month, old, files) {
  if (!old) return { month, remove: true }
  const { total, file, ...payment } = old
  return { ...payment, file: files.some((f) => f.id === file) ? file : undefined }
}
