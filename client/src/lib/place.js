import { daysBetween } from './days.js'
import { ROOM_AREAS, photosDone } from './stays.js'

// Where a stay is among its 7 moments: paid, living there, notice, last day, due, late, back.
export function placeOf(stay, today) {
  const c = stay.case
  if (c.movedOutOn) {
    if (c.state === 'refunded_full') return 6
    const late = daysBetween(c.dueOn, today)
    return late < 0 ? 3 : late === 0 ? 4 : 5
  }
  // The first week is for photos. After that, the rent leads.
  const since = daysBetween(stay.movedIn, today)
  const fresh = since < 1 || (since < 7 && photosDone(stay) < ROOM_AREAS.length && !stay.payments.length)
  return !stay.finished || fresh ? 0 : 1
}
