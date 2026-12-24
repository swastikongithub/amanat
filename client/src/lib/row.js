// The row of PGs on Find a PG: their order, where each one stands, and how a finger moves them. All sizes are css pixels.
// A place in the row is a number: 2 is the third PG, and 2.5 is halfway from the third to the fourth.
import { PHONE_WIDTH } from './phone.js'

// By real walking time. PGs with an unknown walk come last.
export const byWalk = (pgs) => pgs.toSorted((a, b) => (a.walkMinutes ?? Infinity) - (b.walkMinutes ?? Infinity) || a.name.localeCompare(b.name))

// The one that was chosen last in this tab, or the third. That place depends only on the walk, so nobody can buy it.
const OPENS_WITH = 2
export function startOf(pgs, id) {
  const last = pgs.findIndex((pg) => pg.id === id)
  return last >= 0 ? last : Math.max(0, Math.min(OPENS_WITH, pgs.length - 1))
}

// The numbers come from design/light: find-computer, find-computer-no-records and find-phone.
const INNER = 1440
const ARROW = { size: 48, gap: 23, above: 84 }
const LEAST_TALL = 88

// Where everything stands on a first screen of this size.
// top: where the words above the row end. under: the room that the words below the waterline need.
// sheets: ratings are off, so every PG is one clear sheet of glass.
export function stageOf({ width, height, top, under, sheets }) {
  const ground = (share) => Math.round(Math.min(height * share, height - under))
  const tall = (share, line, air) => Math.round(Math.max(LEAST_TALL, Math.min(height * share, line - top - air)))
  if (width <= PHONE_WIDTH) {
    const line = ground(0.616)
    return {
      phone: true, width, height, ground: line, left: 22, step: width - 46,
      big: { room: width - 72, tall: tall(0.362, line, 16), most: Math.round(width * 0.0513), gap: 0.25, broad: 1.25 },
    }
  }
  const line = ground(0.7044)
  const high = tall(0.4138, line, 32)
  const inner = Math.min(width, INNER)
  const edge = (width - inner) / 2
  // On a tall screen the panes also get wider, so that they keep their shape.
  const larger = Math.max(1, high / 336)
  const room = Math.round(Math.max(300, ((sheets ? 420 : 484) * inner * larger) / INNER))
  const centre = Math.round(edge + inner * (sheets ? 0.4444 : 0.482))
  const margin = Math.round((76 * inner) / INNER)
  const beside = ARROW.gap + ARROW.size + 25
  return {
    phone: false, width, height, ground: line,
    // The names stand just below the brightest part of the reflection, so that they can be read.
    words: line + Math.max(20, Math.round((height - line) * 0.1) - 4),
    centre, room, from: edge + margin, to: edge + inner - margin,
    before: sheets ? Math.max(beside, Math.round(inner * 0.085)) : beside, after: sheets ? Math.max(beside, Math.round(inner * 0.118)) : beside,
    big: { room, tall: high, most: Math.round(33 * larger), gap: 0.24, broad: 1.25 },
    small: { room: sheets ? 92 : 330, tall: Math.round(high * 0.351), most: 11, gap: 0.41, broad: 0.78 },
    arrows: { back: centre - room / 2 - ARROW.gap - ARROW.size, next: centre + room / 2 + ARROW.gap, top: line - ARROW.above },
  }
}

const FAR = 8 // more never fit beside the large one
const BETWEEN = 24

// Computer: the chosen PG stands large at the centre, the others small beside it, with their names under them.
// If all PGs of one side fit, they spread out, so that the row begins and ends at the edge of the page.
function around(sizes, chosen, { centre, room, before, after, from, to }) {
  const places = new Map([[chosen, centre]])
  for (const way of [-1, 1]) {
    const side = []
    let edge = centre + (way * room) / 2
    let gap = way < 0 ? before : after
    for (let i = chosen + way; sizes[i] && side.length < FAR; i += way) {
      side.push([i, edge + way * (gap + sizes[i].slot / 2)])
      edge += way * (gap + sizes[i].slot)
      gap = BETWEEN
    }
    const all = !sizes[chosen + way * (side.length + 1)]
    const free = way < 0 ? edge - from : to - edge
    const spread = all && free > 0 ? free / side.length : 0
    side.forEach(([i, x], n) => places.set(i, x + way * spread * (n + 1)))
  }
  return places
}

// Phone: one large PG after the other. The chosen one begins at the left edge, and the next one looks in at the right.
function oneByOne(sizes, chosen, { left, step }) {
  const near = sizes.map((_, i) => i).filter((i) => Math.abs(i - chosen) <= 2)
  return new Map(near.map((i) => [i, left + sizes[i].wide / 2 + (i - chosen) * step]))
}

// sizes: for each PG `wide`, its width when it is large, and `slot`, the room it needs when it is small.
// x(i, at) is the middle of a PG while the row stands at `at`, or undefined when it is out of sight.
export function rowOf(sizes, stage) {
  const known = new Map()
  const placesAt = (k) => {
    if (!known.has(k)) known.set(k, (stage.phone ? oneByOne : around)(sizes, k, stage))
    return known.get(k)
  }
  const x = (i, at) => {
    const k = Math.floor(at)
    const now = placesAt(k).get(i)
    if (k === at || now === undefined) return now
    const then = placesAt(k + 1).get(i)
    return then === undefined ? undefined : now + (then - now) * (at - k)
  }
  return { last: sizes.length - 1, x }
}

// Where the row stands after a finger that holds the PG `held` has gone `dx` pixels: that PG stays exactly under the finger.
// `over` is how far the finger went past the first or the last PG.
const LEAST_STEP = 120
export function slide(row, held, from, dx) {
  const way = dx < 0 ? 1 : -1
  let [at, rest] = [from, Math.abs(dx)]
  while (rest > 0) {
    const next = way > 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1
    if (next > row.last || next < 0) return { at, over: -way * rest }
    const [a, b] = [row.x(held, next - way), row.x(held, next)]
    // A PG that has reached the edge of the page stands still. The row goes on.
    const long = a === undefined || b === undefined ? LEAST_STEP : Math.max(LEAST_STEP, Math.abs(a - b))
    const part = Math.abs(next - at) * long
    if (rest < part) return { at: at + (way * rest) / long, over: 0 }
    rest -= part
    at = next
  }
  return { at, over: 0 }
}

// Past the end there is nothing more: the row gives way less and less.
export const resist = (over) => Math.sign(over) * 48 * (1 - 1 / (1 + Math.abs(over) / 96))

// The PG on which the row comes to rest after the finger let go. `speed` is in PGs per second. A flick always goes on to the next one.
// from: only on a phone, where one swipe is one PG: the PG where the row was going when the finger came down.
const FLICK = 1.2
const FARTHEST = 2 // PGs. However hard someone throws the row, they still see where it went
export function landing(at, speed, last, from) {
  const aim = Math.round(at + Math.max(-FARTHEST, Math.min(FARTHEST, speed * 0.12)))
  const flicked = Math.abs(speed) > FLICK && (aim - at) * speed <= 0
  const to = flicked ? (speed > 0 ? Math.ceil(at) : Math.floor(at)) : aim
  const [least, most] = from === undefined ? [0, last] : [Math.max(0, from - 1), Math.min(last, from + 1)]
  return Math.max(least, Math.min(most, to))
}

// The way to rest. It starts at the speed that the row already has, slows down, and never goes too far.
// part runs from 0 to 1. Gives where the row stands, and its speed there.
export function glide(from, to, speed, seconds) {
  const far = to - from
  const had = far ? (speed * seconds) / far : 0
  const start = had < 0 ? Math.max(-1, had) : Math.min(3, Math.max(2, had))
  return (p) => ({
    at: p === 1 ? to : from + far * (start * (p - 2 * p ** 2 + p ** 3) + 3 * p ** 2 - 2 * p ** 3),
    speed: p === 1 || !seconds ? 0 : (far * (start * (1 - 4 * p + 3 * p ** 2) + 6 * p - 6 * p ** 2)) / seconds,
  })
}
