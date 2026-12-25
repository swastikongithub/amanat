import { stored } from './stored.js'

// The skies of the site. Values: DESIGN_PLAN.md, section 3.
// `above` runs from the top of the sky (0) to the waterline (1), `below` from the waterline to the bottom of the water.
export const SKIES = {
  Dusk: { above: [[0, '#0C1838'], [0.34, '#19346F'], [0.62, '#4069AA'], [0.82, '#94ACC7'], [0.94, '#E4C1A2'], [1, '#F2CA9D']], below: [[0, '#565F7E'], [0.14, '#26345C'], [0.6, '#101A3A'], [1, '#0B142E']], glow: '#FFCF9A' },
  Night: { above: [[0, '#070C1D'], [0.4, '#0F1C42'], [0.75, '#223C76'], [1, '#4A659C']], below: [[0, '#2A3C6A'], [0.2, '#152448'], [1, '#080E22']], glow: '#8FB0F0' },
  Dawn: { above: [[0, '#2F5688'], [0.35, '#6C98C2'], [0.66, '#B9CBD6'], [0.86, '#F1D8BC'], [1, '#FBE2C2']], below: [[0, '#A39A98'], [0.16, '#5B6C8A'], [0.6, '#2F486F'], [1, '#22395E']], glow: '#FFDDB0' },
  Teal: { above: [[0, '#07212B'], [0.36, '#0E454F'], [0.64, '#3B8286'], [0.84, '#9DBFAE'], [1, '#EFD7A6']], below: [[0, '#4E6B6A'], [0.16, '#1B4249'], [0.6, '#0A2A32'], [1, '#071F27']], glow: '#FFDFA0' },
  Plum: { above: [[0, '#17132F'], [0.36, '#352B5E'], [0.64, '#7C6594'], [0.84, '#D0A09A'], [1, '#F6C79C']], below: [[0, '#6D5C72'], [0.16, '#352E55'], [0.6, '#1A1636'], [1, '#120F29']], glow: '#FFC79A' },
  Slate: { above: [[0, '#1B2B3F'], [0.38, '#3C5A78'], [0.68, '#86A2B5'], [0.88, '#D3D2C6'], [1, '#EAD9BE']], below: [[0, '#7C8688'], [0.16, '#3A5064'], [0.6, '#1E3044'], [1, '#162536']], glow: '#FFE3BB' },
  'Soft morning': { above: [[0, '#A9CBF0'], [0.36, '#CFE1F3'], [0.7, '#F3E6D6'], [0.9, '#FFD5A5'], [1, '#FFC288']], below: [[0, '#5C6480'], [0.1, '#2C3A62'], [0.45, '#121D40'], [1, '#0A122B']], glow: '#FFB66E' },
  Ember: { above: [[0, '#130D1D'], [0.4, '#371A31'], [0.7, '#843837'], [0.88, '#D67649'], [1, '#F4AE70']], below: [[0, '#7A4038'], [0.14, '#3B1D2C'], [0.6, '#1C0F20'], [1, '#130A18']], glow: '#FFB070' },
  Morning: { above: [[0, '#8DBFF1'], [0.4, '#C2DDF5'], [0.75, '#F1EDE2'], [1, '#FFF1D8']], below: [[0, '#B9C3CC'], [0.12, '#5B7BA2'], [0.5, '#3F608E'], [1, '#2C4A76']], glow: '#FFF6E4' },
}

// Only these belong to PGs, and none of them says anything about a PG.
export const PG_SKIES = ['Dusk', 'Night', 'Dawn', 'Teal', 'Plum', 'Slate']

// A PG gets its sky from its ID, and keeps it.
export const skyOf = (id) => PG_SKIES[[...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 1_000_003, 7) % PG_SKIES.length]

// The skies of a list. Where two neighbours would share one, the second takes the next.
export const skiesOf = (ids) => ids.reduce((shown, id) => {
  const own = skyOf(id)
  return [...shown, own === shown.at(-1) ? PG_SKIES[(PG_SKIES.indexOf(own) + 1) % PG_SKIES.length] : own]
}, [])

// Where a list gave a PG another sky than its own, this browser remembers it, also for a page that opens in a new tab.
const other = stored('amanat.skies', {})
export const keepSkies = (shown) => { if (shown.size) other.set(Object.fromEntries([...shown].filter(([id, sky]) => sky !== skyOf(id)))) }

// A link carries the sky that was shown, state={{ sky }}, so that nothing changes on the way to the PG's page.
export const shownSky = (state, id) => [state?.sky, other.get()[id]].find((sky) => PG_SKIES.includes(sky)) ?? skyOf(id)

const WHITE = '#FFFFFF'
const NIGHT = '#0B1634'

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const hex = (parts) => `#${parts.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
export const blend = (a, b, t) => { const to = rgb(b); return hex(rgb(a).map((v, i) => v + (to[i] - v) * t)) }
// Light that falls on a colour: it only gets lighter, and never more than white.
export const lit = (under, light, amount) => under.map((v, i) => v + light[i] * amount * (1 - v / 255))

const brightness = (parts) => {
  const [r, g, b] = parts.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => {
  const [x, y] = [brightness(a), brightness(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// The colour at any height, as [r, g, b]. A smooth curve through the stops: straight lines between them show as bands.
export function ramp(stops) {
  const xs = stops.map(([p]) => p)
  const colours = stops.map(([, c]) => rgb(c))
  const curves = [0, 1, 2].map((ch) => {
    const ys = colours.map((c) => c[ch])
    const steps = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]))
    // Flat where the direction turns, so that the curve never leaves the range of its two stops.
    const slopes = xs.map((_, i) => { const [a = steps[0], b = steps.at(-1)] = [steps[i - 1], steps[i]]; return a * b <= 0 ? 0 : (2 * a * b) / (a + b) })
    return { ys, slopes }
  })
  return (p) => {
    let i = 0
    while (i < xs.length - 2 && p > xs[i + 1]) i++
    const wide = xs[i + 1] - xs[i]
    const t = Math.max(0, Math.min(1, (p - xs[i]) / wide))
    return curves.map(({ ys, slopes }) => (1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * wide * slopes[i] + t * t * (3 - 2 * t) * ys[i + 1] - t * t * (1 - t) * wide * slopes[i + 1])
  }
}

// How strong the glow at the waterline is, from its middle (0) to its edge (1), and how high it reaches at most.
export const GLOW = 0.5
export const GLOW_REACH = 0.5
export const fade = (far) => (far >= 1 ? 0 : (1 - far) ** 2 * (1 + far))

// How much of the panes the water gives back at the waterline. Where text stands it may be less, but never under the least.
export const REFLECTION = 0.42
const LEAST_REFLECTION = 0.2
const PANE = rgb('#FFE6BE')
export const WARM_AIR = rgb('#FFC27A')

// The rule is 4.5 to 1. The rest is for the grain of the sky.
const LEAST = 4.75
const steps = (from, to, by) => Array.from({ length: Math.floor(Math.abs(to - from) / by + 1e-9) + 1 }, (_, i) => from + Math.sign(to - from) * by * i)

// The colour that stood at `was` now stands at `now`, and everything around it follows.
// Only what leaves at the top or the bottom is lost.
function moved(stops, was, now) {
  if (was === now) return stops
  if (now === 0) return [[0, hex(ramp(stops)(was))], ...stops.filter(([p]) => p > was).map(([p, c]) => [(p - was) / (1 - was), c])]
  if (now === 1) return [...stops.filter(([p]) => p < was).map(([p, c]) => [p / was, c]), [1, hex(ramp(stops)(was))]]
  return stops.map(([p, c]) => [p <= was ? (p * now) / was : now + ((p - was) * (1 - now)) / (1 - was), c])
}

// Does this text read at all these heights, also with the light that can fall there?
function reads(stops, { text, heights, falls }) {
  const [at, ink] = [ramp(stops), rgb(text)]
  return heights.every((p) => { const c = at(p); return contrast(c, ink) >= LEAST && contrast(falls(c, p), ink) >= LEAST })
}

// Moves the light of a gradient, and only then mixes in black or white, until text reads.
function soften(stops, { now, from, ...where }) {
  for (const much of steps(0, 1, 0.05)) {
    const mixed = much ? stops.map(([p, c]) => [p, blend(c, where.text === WHITE ? '#000000' : WHITE, much)]) : stops
    const tries = (was) => { const list = moved(mixed, was, now); return reads(list, where) && { stops: list, changed: 2 * much + Math.abs(was - now) } }
    // If the smallest and the largest move both fail, the ones between them do too.
    const found = tries(from[0]) || (tries(from.at(-1)) && from.reduce((one, was) => one || tries(was), false))
    if (found) return found
  }
  // Nothing reads everywhere, for example text at 200% that runs down into the light. The deepest colours are the best there is.
  return { stops: stops.map(([p, c]) => [p, blend(c, where.text === WHITE ? '#000000' : WHITE, 0.7)]), changed: 3 }
}

// Where text stands: on the sky from the top down to here, and in the water from here on.
export const TEXT_UNTIL = 0.72
export const WATER_TEXT = 0.1

// Working out a sky takes a few milliseconds, so each one is worked out once. The same sky also stays the same object.
function once(work) {
  const known = new WeakMap()
  return (sky, until = TEXT_UNTIL, near = 0) => {
    if (!known.has(sky)) known.set(sky, new Map())
    const mine = known.get(sky)
    const key = `${until} ${near}`
    if (!mine.has(key)) mine.set(key, work(sky, until, near))
    return mine.get(key)
  }
}

// The same sky, with text that can be read. `on` is white or dark, whichever changes the sky less. In the water it is always white.
// `near` is how much light of the panes reaches the text (0 to 1).
export const readable = once((sky, until, near) => {
  const glow = sky.glow && rgb(sky.glow)
  const falls = (c, p) => (glow ? lit(lit(c, glow, GLOW * fade((1 - p) / GLOW_REACH)), WARM_AIR, near) : c)
  // Each search starts where its text is hardest to read, so that most tries end at once.
  const heights = steps(0, until, until / 40)
  const [first, second] = [
    { on: WHITE, ...soften(sky.above, { text: WHITE, heights: heights.toReversed(), falls, now: until, from: steps(until, until / 3, 0.02) }) },
    { on: NIGHT, ...soften(sky.above, { text: NIGHT, heights, falls, now: 0, from: steps(0, 0.4, 0.02) }) },
  ].sort((a, b) => a.changed - b.changed)
  // The water keeps its colours if a weaker reflection is enough.
  const water = { text: WHITE, heights: steps(WATER_TEXT, 1, 0.03), now: WATER_TEXT }
  const mirrored = (much) => (c) => c.map((v, i) => v + (PANE[i] - v) * much)
  const reflection = steps(REFLECTION, LEAST_REFLECTION, 0.02).find((much) => reads(sky.below, { ...water, falls: mirrored(much) })) ?? LEAST_REFLECTION
  const below = soften(sky.below, { ...water, falls: mirrored(reflection), from: steps(WATER_TEXT, 0.3, 0.02) }).stops
  return { ...sky, above: first.stops, below, reflection, on: first.on, off: second.on, softened: first.changed > 0 }
})

// Dark words stand on a light sky. There, what is chosen and what a keyboard reached look as they do on white, see tokens.css.
export const isLight = (sky) => sky.on === NIGHT
export const skyClass = (sky) => (isLight(sky) ? 'on-sky light-sky' : 'on-sky')

// A student's own three colours: top, middle and horizon. The water is a dark mirror of them.
// The same colours give the same object, so that nothing is drawn again.
const own = new Map()
export function ownSky([top, middle, horizon]) {
  const key = [top, middle, horizon].join()
  if (own.has(key)) return own.get(key)
  if (own.size > 50) own.clear()
  const deep = blend(top, middle, 0.3)
  const sky = {
    above: [[0, top], [0.36, blend(top, middle, 0.6)], [0.64, middle], [0.86, blend(middle, horizon, 0.65)], [1, horizon]],
    below: [[0, blend(blend(horizon, deep, 0.6), '#000000', 0.35)], [0.14, blend(deep, '#000000', 0.62)], [0.6, blend(deep, '#000000', 0.8)], [1, blend(deep, '#000000', 0.86)]],
    glow: blend(horizon, WHITE, 0.35),
  }
  own.set(key, sky)
  return sky
}

// A sky as a CSS gradient, with the waterline at this height (0 to 1). It stands in until the real one is drawn.
export const cssSky = ({ above, below }, ground = 1) => `linear-gradient(${[...above.map(([p, c]) => [p * ground, c]), ...(ground < 1 ? below.map(([p, c]) => [ground + p * (1 - ground), c]) : [])].map(([p, c]) => `${c} ${Math.round(p * 1000) / 10}%`).join()})`

// For pages that are not redesigned yet: the sky without water and glow, readable all the way down, also as a CSS gradient.
export const flatSky = once((sky) => readable({ ...sky, glow: undefined }, 1))
export function skyVars(sky) {
  const flat = flatSky(sky)
  return { '--sky': cssSky(flat), '--on': flat.on }
}
