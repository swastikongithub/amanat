// Draws the picture of a PG: panes of glass on still water. One pane is one student, filled with light as far as
// their deposit came back. Values: DESIGN_PLAN.md, section 5. Everything here works in device pixels unless it says css.
import { GLOW, GLOW_REACH, REFLECTION, WARM_AIR, WATER_TEXT, fade, lit, ramp } from './skies.js'

export const MOST_PANES = 24
const KINDS = ['onTime', 'late', 'part', 'none']
const FILL = { onTime: 1, late: 1, none: 0 }

const sum = (list) => list.reduce((a, b) => a + b, 0)

// More cases than panes: the same shares, and every kind that exists keeps at least one pane.
function shareOut(counts, total) {
  const exact = counts.map((n) => (n * total) / sum(counts))
  const panes = exact.map((n) => n && Math.max(1, Math.floor(n)))
  const most = (score) => panes.reduce((best, _, i) => (score(i) > score(best) ? i : best), 0)
  while (sum(panes) < total) panes[most((i) => exact[i] - panes[i])]++
  while (sum(panes) > total) panes[most((i) => (panes[i] > 1 ? panes[i] - exact[i] : -Infinity))]--
  return panes
}

// The panes of a public record, or null for the clear sheet: no records, 1 or 2 cases, or ratings switched off.
export function panesOf(record) {
  if (!record?.cases) return null
  const counts = KINDS.map((kind) => record[kind])
  const [onTime, late, part, none] = record.cases > MOST_PANES ? shareOut(counts, MOST_PANES) : counts
  // Below 5 cases the server does not say how much came back, so a part is shown as half.
  const shares = record.parts ? record.parts.toSorted((a, b) => b - a) : Array(record.part).fill(0.5)
  const parts = Array.from({ length: part }, (_, i) => {
    const these = shares.slice(Math.floor((i * shares.length) / part), Math.floor(((i + 1) * shares.length) / part))
    return { kind: 'part', fill: sum(these) / these.length }
  })
  const many = (kind, count) => Array(count).fill({ kind, fill: FILL[kind] })
  return [...many('onTime', onTime), ...many('late', late), ...parts, ...many('none', none)]
}

// Where the panes stand, in css pixels that fall on whole device pixels, so that every edge is crisp and every pane is
// as wide as the next. `room` says what a screen offers: left and width, `ground` is the height of the waterline,
// `tall` the height of the panes, `most` the widest pane. No panes means one clear sheet, at most `broad` times as wide as it is tall.
export function fit(panes, { left, width, ground, tall, most = 46, gap = 0.24, broad = 1.13 }, scale) {
  const px = (css) => Math.round(css * scale)
  const [room, height] = [px(width), px(tall)]
  const n = panes?.length ?? 1
  const ideal = panes ? room / (n + (n - 1) * gap) : Math.min(room, height * broad)
  const narrow = ideal <= px(most) || !panes
  const one = Math.max(1, Math.floor(panes ? Math.min(ideal, px(most)) : ideal))
  const between = narrow ? Math.floor((room - n * one) / Math.max(1, n - 1)) : Math.round(one * gap)
  // Pixels that are left over go into the gaps, one each, so that the first and the last pane line up with the text above
  // and below. In a small picture that would show, so there the row is a little shorter.
  const all = narrow && n > 1 && between >= 8 ? room : n * one + (n - 1) * Math.max(1, between)
  const start = n > 1 && all > room ? 0 : (room - all) / 2
  const at = (i) => (n > 1 ? Math.round((i * (all - one)) / (n - 1)) / scale : 0)
  const x = Math.round(left * scale + start) / scale
  const top = (px(ground) - height) / scale
  return { left: x, top, width: all / scale, tall: height / scale, ground: px(ground) / scale, pane: one / scale, count: n, at, middle: (i) => x + at(i) + one / scale / 2 }
}

// The runs of equal panes with their middle, for the numbers and words under them.
export function groupsOf(panes, place) {
  return KINDS.map((kind) => {
    const first = panes.findIndex((p) => p.kind === kind)
    const count = panes.filter((p) => p.kind === kind).length
    return { kind, count, middle: (place.middle(first) + place.middle(first + count - 1)) / 2 }
  }).filter((g) => g.count)
}

const WARM = { light: ['#FFF9EE', '#FFE6BE', '#FFC987'], side: ['rgb(214 130 50/.34)', 'rgb(214 130 50/.26)'], air: WARM_AIR }
const COOL = { light: ['#EEF5FF', '#BFD6FF', '#8FB2F5'], side: ['rgb(70 110 200/.38)', 'rgb(70 110 200/.3)'], air: [141, 178, 255] }

const gradient = (c, [x0, y0, x1, y1], stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [p, colour] of stops) g.addColorStop(p, colour); return g }
const shape = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r) }
const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height })

// Draws all panes, each lit as far as `filled` says (0 to 1), side by side from the left edge of the canvas.
export function drawPanes(c, panes, filled, { pane, at, tall, scale, corner = 3 }) {
  const [one, h] = [pane, tall].map((v) => Math.round(v * scale))
  const line = Math.max(1, Math.round(scale))
  const r = Math.min(corner * scale, one * 0.12)
  const glass = gradient(c, [0, 0, one, h], [[0, 'rgb(150 185 240/.26)'], [0.35, 'rgb(24 44 96/.34)'], [1, 'rgb(10 20 52/.55)']])
  const sheen = gradient(c, [0, 0, one * 1.6, h * 0.5], [[0, 'rgb(255 255 255/.2)'], [0.5, 'rgb(255 255 255/.03)'], [0.51, 'rgb(255 255 255/0)']])
  // The light is drawn 1 high and stretched, so that it can rise without new gradients.
  const inks = [WARM, COOL].map((colour) => ({
    up: gradient(c, [0, 0, 0, 1], [[0, colour.light[1]], [0.25, colour.light[0]], [0.75, colour.light[1]], [1, colour.light[2]]]),
    // Stronger in the middle of the glass.
    across: gradient(c, [0, 0, one, 0], [[0, colour.side[0]], [0.28, 'rgb(255 255 255/0)'], [0.62, 'rgb(255 255 255/.28)'], [1, colour.side[1]]]),
  }))
  const haze = gradient(c, [0, 0, 0, 1], [[0, 'rgb(255 214 150/0)'], [1, 'rgb(255 214 150/.42)']])

  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  panes.forEach(({ kind }, i) => {
    const high = Math.round(h * filled[i])
    c.save()
    c.translate(Math.round(at(i) * scale), 0)
    shape(c, 0, 0, one, h, r)
    c.save()
    c.clip()
    c.fillStyle = glass
    c.fillRect(0, 0, one, h)
    c.fillStyle = sheen
    c.fillRect(0, 0, one, h)
    if (high) {
      const { up, across } = inks[kind === 'late' ? 1 : 0]
      c.save()
      c.translate(0, h - high)
      c.scale(1, high)
      c.fillStyle = up
      c.fillRect(0, 0, one, 1)
      c.fillStyle = across
      c.fillRect(0, 0, one, 1)
      c.restore()
      if (high < h) {
        c.save()
        c.translate(0, h - high - h * 0.2)
        c.scale(1, h * 0.2)
        c.fillStyle = haze
        c.fillRect(0, 0, one, 1)
        c.restore()
        c.fillStyle = 'rgb(255 252 240/.95)'
        c.fillRect(0, h - high, one, Math.round(1.4 * scale))
      }
    }
    c.restore()
    c.lineWidth = line
    c.strokeStyle = high === h ? 'rgb(255 255 255/.55)' : 'rgb(205 222 255/.62)'
    shape(c, line / 2, line / 2, one - line, h - line, r)
    c.stroke()
    c.restore()
  })
}

// No records yet: one clear sheet of glass, and no count.
export function drawSheet(c, { pane, tall, scale }) {
  const [w, h] = [pane, tall].map((v) => Math.round(v * scale))
  const line = Math.max(1, Math.round(scale))
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.save()
  shape(c, 0, 0, w, h, 4 * scale)
  c.clip()
  c.fillStyle = gradient(c, [0, 0, 0, h], [[0, 'rgb(214 230 255/.3)'], [0.5, 'rgb(214 230 255/.1)'], [1, 'rgb(255 236 206/.34)']])
  c.fillRect(0, 0, w, h)
  c.fillStyle = gradient(c, [0, 0, w, 0], [[0, 'rgb(255 255 255/.26)'], [0.05, 'rgb(255 255 255/0)'], [0.93, 'rgb(255 255 255/0)'], [1, 'rgb(255 255 255/.18)']])
  c.fillRect(0, 0, w, h)
  c.restore()
  c.lineWidth = line
  c.strokeStyle = 'rgb(240 246 255/.75)'
  shape(c, line / 2, line / 2, w - line, h - line, 4 * scale)
  c.stroke()
}

// What the water gives back is soft, so half a pixel for each css pixel is enough. The browser stretches it smoothly.
const SOFT = 0.5
const SPREAD = 8
export const reflectionSize = ({ width, tall }) => ({ left: -SPREAD, width: width + 2 * SPREAD, height: tall * 0.62 })
const BLUR = 2.2
const TAPS = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((x) => [x * BLUR, Math.exp((-x * x) / 2)])
const TAPS_SUM = sum(TAPS.map(([, much]) => much))

// The panes upside down, a little blurred. It starts at full strength exactly at the waterline, so there is no seam.
// `deep` is the height of the water. Where text stands, it is only as strong as the sky allows. `place.mirror` makes all of it weaker.
export function drawReflection(c, glass, place, sky, deep) {
  const { width, height } = reflectionSize(place)
  const [w, h] = [width, height].map((v) => Math.max(1, Math.round(v * SOFT)))
  if (c.canvas.width !== w || c.canvas.height !== h) Object.assign(c.canvas, { width: w, height: h })
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalCompositeOperation = 'copy'
  c.fillStyle = '#0000'
  c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'lighter'
  c.imageSmoothingQuality = 'medium'
  for (const [x, much] of TAPS) {
    c.globalAlpha = much / TAPS_SUM
    c.setTransform(SOFT, 0, 0, -SOFT, (SPREAD + x) * SOFT, place.tall * SOFT)
    c.drawImage(glass, 0, 0, place.width, place.tall)
  }
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalAlpha = 1
  c.globalCompositeOperation = 'destination-in'
  const text = Math.min(0.9, (WATER_TEXT * deep) / height)
  const strong = REFLECTION * (place.mirror ?? 1)
  c.fillStyle = gradient(c, [0, 0, 0, h], [[0, `rgb(0 0 0/${strong})`], [text, `rgb(0 0 0/${Math.min(sky.reflection ?? 1, strong * (1 - text))})`], [1, '#0000']])
  c.fillRect(0, 0, w, h)
}

// How much light a row of panes throws into the air: two soft layers, 20% and 5% of the height.
const LAYERS = [[0.2, 0.62], [0.05, 0.5]]
const AIR = 0.7
export const glowSize = ({ width, tall }) => ({ left: -AIR * tall, top: -AIR * tall, width: width + 2 * AIR * tall, height: tall * (1 + 2 * AIR) })
// How much of it reaches a place this far from the panes, at most.
export const nearGlow = (far, tall) => sum(LAYERS.map(([part, much]) => much * soft(-far, part * tall)))
// A soft step from 0 to 1. Close enough to a blurred edge, and much cheaper than blurring. Safari cannot blur in a canvas.
const soft = (far, blur) => 1 / (1 + Math.exp((-1.7 * far) / blur))
// The colour of the scene at a height, `down` css pixels below its top, in the middle of the picture.
const behind = (sky, ground, deep) => {
  const [above, below] = [ramp(sky.above), ramp(sky.below)]
  const glow = [1, 3, 5].map((i) => parseInt(sky.glow.slice(i, i + 2), 16))
  return (down) => (down < ground ? lit(above(down / ground), glow, GLOW * fade((ground - down) / ground / GLOW_REACH)) : below((down - ground) / deep))
}

// The light in the air, as pixels with alpha. Its colours already hold the sky behind it, so that it lies on the sky like
// real light and needs no blend mode, which would be slow when the glass moves. Runs on every frame while light rises.
export function glowOf(panes, filled, place, sky, deep, strength = 1) {
  const { tall, ground, at: start, pane: wide } = place
  const cell = tall / 40
  const size = glowSize(place)
  const [w, h] = [size.width, size.height].map((v) => Math.ceil(v / cell))
  const base = tall - size.top

  // Panes of one colour that are lit alike share their rows, so there is one strip across and one down for each group.
  const alike = new Map()
  panes.forEach((pane, i) => {
    if (!filled[i]) return
    const late = pane.kind === 'late'
    const key = `${late}${Math.round(filled[i] * 60)}`
    if (!alike.has(key)) alike.set(key, { late, high: filled[i] * tall, from: [] })
    alike.get(key).from.push(start(i) - size.left)
  })
  const groups = [...alike.values()].flatMap(({ late, high, from }) => LAYERS.map(([part, much], layer) => {
    const blur = part * tall
    const [across, down] = [new Float32Array(w), new Float32Array(h)]
    for (let x = 0; x < w; x++) for (const x0 of from) across[x] += soft((x + 0.5) * cell - x0, blur) - soft((x + 0.5) * cell - x0 - wide, blur)
    for (let y = 0; y < h; y++) down[y] = (soft((y + 0.5) * cell - base + high, blur) - soft((y + 0.5) * cell - base, blur)) * much * strength
    return { slot: layer * 2 + (late ? 1 : 0), across, down }
  }))

  const data = new Uint8ClampedArray(w * h * 4)
  const at = behind(sky, ground, deep)
  // How much warm and cool light there is along one row, for the wide layer and for the near one.
  const light = [0, 1, 2, 3].map(() => new Float32Array(w))
  const [wideWarm, wideCool, nearWarm, nearCool] = light
  const [warm, cool] = [WARM, COOL].map(({ air }) => air.map((v) => v / 255))
  for (let y = 0; y < h; y++) {
    // The light is in the air, not in the water: it ends where text begins.
    const drowned = Math.max(0, 1 - ((y + 0.5) * cell - base) / (WATER_TEXT * deep))
    if (!drowned) break
    for (const row of light) row.fill(0)
    for (const { slot, across, down } of groups) {
      const [row, much] = [light[slot], down[y] * Math.min(1, drowned)]
      if (much > 0.001) for (let x = 0; x < w; x++) row[x] += across[x] * much
    }
    const [r0, g0, b0] = at(ground - base + (y + 0.5) * cell)
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      const r = 1 - (1 - wideWarm[x] * warm[0] - wideCool[x] * cool[0]) * (1 - nearWarm[x] * warm[0] - nearCool[x] * cool[0])
      const g = 1 - (1 - wideWarm[x] * warm[1] - wideCool[x] * cool[1]) * (1 - nearWarm[x] * warm[1] - nearCool[x] * cool[1])
      const b = 1 - (1 - wideWarm[x] * warm[2] - wideCool[x] * cool[2]) * (1 - nearWarm[x] * warm[2] - nearCool[x] * cool[2])
      const alpha = Math.max(r, g, b)
      if (alpha < 0.002) continue
      data[i] = r0 + (r / alpha) * (255 - r0)
      data[i + 1] = g0 + (g / alpha) * (255 - g0)
      data[i + 2] = b0 + (b / alpha) * (255 - b0)
      data[i + 3] = alpha * 255
    }
  }
  return { data, width: w, height: h }
}

export function drawGlow(c, ...about) {
  const { data, width, height } = glowOf(...about)
  Object.assign(c.canvas, { width, height })
  c.putImageData(new ImageData(data, width, height), 0, 0)
}

// The sky and the water. A narrow strip is worked out pixel by pixel with fine grain, so that no colour step can be seen,
// and is repeated sideways. Then comes the glow at the waterline, around `middle`.
const STRIP = 128
// The same grain every time, so that nothing flickers when a picture is drawn again.
let seed = 7
const GRAIN = Float32Array.from({ length: 16384 }, () => { seed = (seed * 48271) % 2147483647; return seed / 1073741823.5 - 1 })
export function drawSky(c, { width, height, ground, middle = width / 2, scale }, sky) {
  const [w, h, line] = [width, height, ground].map((v) => Math.round(v * scale))
  const strip = canvas(STRIP, h)
  const pixels = new ImageData(STRIP, h)
  const [above, below] = [ramp(sky.above), ramp(sky.below)]
  const { data } = pixels
  for (let y = 0, i = 0; y < h; y++) {
    const [r, g, b] = y < line ? above((y + 0.5) / line) : below((y + 0.5 - line) / (h - line))
    const tone = (r + g + b) / 765
    const rough = 1 + 8 * tone * (1 - tone)
    for (let x = 0; x < STRIP; x++, i += 4) {
      const noise = GRAIN[(y * 151 + x) & 16383] * rough
      data[i] = r + noise
      data[i + 1] = g + noise
      data[i + 2] = b + noise
      data[i + 3] = 255
    }
  }
  strip.getContext('2d').putImageData(pixels, 0, 0)
  c.fillStyle = c.createPattern(strip, 'repeat-x')
  c.fillRect(0, 0, w, h)

  const wide = Math.min(280 + 0.36 * width, 0.7 * width + 140) * scale
  const tall = Math.min(0.42 * wide, GLOW_REACH * line)
  c.save()
  c.beginPath()
  c.rect(0, 0, w, line)
  c.clip()
  c.globalCompositeOperation = 'screen'
  c.translate(middle * scale, line)
  c.scale(1, tall / wide)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, wide)
  for (let far = 0; far <= 1; far += 0.0625) g.addColorStop(far, `${sky.glow}${Math.round(GLOW * fade(far) * 255).toString(16).padStart(2, '0')}`)
  c.fillStyle = g
  c.fillRect(-wide, -wide, 2 * wide, wide)
  c.restore()
}

// The small picture of a list: everything in one canvas. `room` says where the panes stand, as for fit().
export const cardRoom = (width, height) => ({ ground: height * 0.79, left: width * 0.16, width: width * 0.68, tall: height * 0.55, most: 16, gap: 0.26 })
export function drawCard(target, { width, height, scale }, panes, sky, { ground: line, ...room } = cardRoom(width, height)) {
  const c = Object.assign(target, { width: Math.round(width * scale), height: Math.round(height * scale) }).getContext('2d')
  const ground = Math.round(line * scale) / scale
  const deep = height - ground
  drawSky(c, { width, height, ground, scale }, sky)
  const place = { ...fit(panes, { ...room, ground }, scale), scale, corner: 2 }
  const glass = canvas(Math.round(place.width * scale), Math.round(place.tall * scale))
  c.scale(scale, scale)
  if (panes) {
    const filled = panes.map((p) => p.fill)
    drawPanes(glass.getContext('2d'), panes, filled, place)
    const air = canvas(1, 1)
    drawGlow(air.getContext('2d'), panes, filled, place, sky, deep, 0.9)
    const { left, top, width: w, height: h } = glowSize(place)
    c.drawImage(air, place.left + left, place.top + top, w, h)
  } else drawSheet(glass.getContext('2d'), place)
  const water = canvas(1, 1)
  drawReflection(water.getContext('2d'), glass, place, sky, deep)
  const { left, width: w, height: h } = reflectionSize(place)
  c.drawImage(water, place.left + left, place.ground, w, h)
  c.drawImage(glass, place.left, place.top, place.width, place.tall)
}
