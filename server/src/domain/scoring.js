import { RULES } from '../config/rules.js'
import { addMonths, daysBetween } from './dates.js'

// Points for one case, or null when it says nothing yet or never will.
export function pointsFor({ owed, returned, onTime, overdue }) {
  if (owed <= 0) return null
  if (returned >= owed) return onTime ? RULES.points.full : RULES.points.late
  if (returned > 0) return RULES.points.late * (returned / owed)
  return overdue ? 0 : null
}

export const tierOf = (cases) => (cases === 0 ? 'none' : cases < RULES.casesForCounts ? 'few' : cases < RULES.casesForStars ? 'counts' : cases < RULES.casesForFullStars ? 'early' : 'stars')

// Average points / 20, rounded half up to 1 decimal. Null below 5 cases.
export function ratingOf(points) {
  if (points.length < RULES.casesForStars) return null
  const sum = points.reduce((a, b) => a + b, 0)
  // Whole numbers for as long as possible: 3.05 x 10 is not always 30.5 on a computer.
  return Math.floor((sum * 10) / (points.length * 20) + 0.5 + 1e-9) / 10
}

function median(list) {
  if (!list.length) return undefined
  const sorted = [...list].sort((a, b) => a - b)
  const half = sorted.length >> 1
  return Math.round(sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2)
}

// The rating if one student who got nothing back is paid in full now. Null when there is no rating, or nobody to pay.
export function betterRating(points) {
  if (ratingOf(points) === null || !points.includes(0)) return null
  return ratingOf(points.with(points.indexOf(0), RULES.points.late))
}

const days = (c) => (c.fullOn ? daysBetween(c.movedOutOn, c.fullOn) : undefined)

const recentOnly = (cases, today) => cases.filter((c) => c.movedOutOn >= addMonths(today, -RULES.ratingMonths))

// What the public may see about one PG, or about one owner with all their PGs.
export function recordOf(cases, today) {
  const recent = recentOnly(cases, today)
  const counted = recent.filter((c) => c.state === 'counted' && c.points != null).sort((a, b) => b.points - a.points)
  const disputed = recent.filter((c) => c.state === 'disputed').length
  const tier = tierOf(counted.length)
  if (tier === 'none' || tier === 'few') return { tier, disputed }

  const count = (test) => counted.filter(test).length
  const onTime = count((c) => c.points === RULES.points.full)
  const late = count((c) => c.fullOn && c.points === RULES.points.late)
  const none = count((c) => c.points === 0)
  const tracked = count((c) => c.tracked)
  const rating = ratingOf(counted.map((c) => c.points))
  // Money can come back before the last day. Then nobody waited.
  const wait = median(counted.map(days).filter((d) => d != null).map((d) => Math.max(0, d)))
  const lines = counted.map((c) => ({ year: c.movedOutOn.slice(0, 4), paid: c.deposit, back: c.returned, ...(c.fullOn && { days: days(c) }) }))
  // What is not known is left out, because a database would turn it into "null".
  return {
    tier, disputed, cases: counted.length, ...(rating !== null && { rating }), ...(wait !== undefined && { wait }),
    onTime, late, none, part: counted.length - onTime - late - none, full: onTime + late,
    tracked, reported: counted.length - tracked,
    // Single cases only from 5 on, best first, so that the order does not show who came when.
    // `parts` is for lists, which leave the lines out: how much of each deposit came back, where only a part did.
    ...(tier !== 'counts' && { lines, parts: lines.slice(onTime + late, counted.length - none).map((l) => l.back / l.paid) }),
  }
}

// What only the owner sees next to it, and how often they answered.
export function ownerView(cases, today) {
  const recent = recentOnly(cases, today)
  const better = betterRating(recent.filter((c) => c.state === 'counted' && c.points != null).map((c) => c.points))
  const told = recent.filter((c) => c.told)
  return { ...(better !== null && { better }), replies: { told: told.length, replied: told.filter((c) => c.replied).length } }
}
