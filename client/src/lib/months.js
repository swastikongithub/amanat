import { monthsBetween } from './days.js'
import { MOST_PANES } from './light.js'

const pane = (fill) => ({ kind: fill === 1 ? 'onTime' : fill ? 'part' : 'none', fill })
const all = (count, fill) => Array.from({ length: count }, () => pane(fill))

// The months of a stay, oldest first, and whether the rent of each one is saved. They end with the last day, if it is known,
// and otherwise with this month: nobody knows how long someone will stay.
export function monthsOf(stay, today) {
  const { movedOutOn, leaveOn } = stay.case
  const end = movedOutOn ?? (leaveOn > today ? leaveOn : today)
  const months = monthsBetween(stay.movedIn, end > stay.movedIn ? end : stay.movedIn).reverse()
  return months.map((month) => ({ month, saved: stay.payments.some((p) => p.month === month) }))
}

// The panes of a deposit at one of its 7 moments, see lib/place.js. `now` is where the stay is, `at` the moment that is shown.
// While living there, one pane is one month of rent. Then the light says how much of the money is back.
export function panesAt(stay, today, now, at = now) {
  const months = monthsOf(stay, today)
  const count = Math.min(months.length, MOST_PANES)
  const { owed, returned } = stay.case
  const share = owed > 0 ? Math.min(1, (returned ?? 0) / owed) : 0
  if (at === 0) return now === 0 && stay.finished ? [pane(started(stay)), ...all(count - 1, 0)] : all(count, 0)
  if (at < 3) {
    // More months than panes: a pane is a few months, filled as far as their rent is saved.
    return Array.from({ length: count }, (_, i) => {
      const these = months.slice(Math.floor((i * months.length) / count), Math.floor(((i + 1) * months.length) / count))
      return pane(these.filter((m) => m.saved).length / these.length)
    })
  }
  if (at < 5) return all(count, at === now && share ? share : 1)
  if (at === 5) return all(count, now === 5 ? share : 0)
  return all(count, now === 6 && !owed ? 0 : 1)
}

// The first pane begins to fill: a little for the deposit itself, and more with each kind of proof.
function started(stay) {
  const kinds = new Set(stay.files.map((f) => (f.type === 'room_photo' ? f.area : f.type)))
  return Math.min(0.9, 0.2 + kinds.size * 0.1)
}
