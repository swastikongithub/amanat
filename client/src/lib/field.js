import { LIGHT, OTHERS, SHEET, TIMES, exampleOf, onScreen, stateAt } from './home.js'
import { ramp } from './skies.js'

// What moves on the landing page, and the flat way to draw it. One loop for everything: it runs while something changes, and then it stops,
// so an open page that nobody touches costs nothing.

const COLOURS = 32
const tables = TIMES.map(({ above, below }) => [above, below].map((stops) => { const at = ramp(stops); return Array.from({ length: COLOURS }, (_, i) => at(i / (COLOURS - 1)).map((v) => Math.max(0, Math.min(255, v)))) }))
// The colours of the sky or the water at this time, from top to bottom, 0 to 255.
export function coloursAt(time, part) {
  const i = Math.min(TIMES.length - 2, Math.floor(time)), t = time - i
  return tables[i][part].map((c, k) => c.map((v, ch) => v + (tables[i + 1][part][k][ch] - v) * t))
}

const REACH = 0.13 // how far the lamp shines, as a share of the width
const clamp = (v) => Math.max(0, Math.min(1, v))

// own: for each PG its real record as [on time, late, part, nothing], or null. onStep(field) moves the words with the picture.
export function createField({ places, own, phone, onStep }) {
  const field = {
    places, own, phone, at: 0, now: stateAt(0, phone), size: { width: 1, height: 1 },
    examples: places.map((_, i) => exampleOf(i)), lit: new Float32Array(places.length), near: -1,
    // The lamp in the hand of whoever looks, as a share of the screen.
    lamp: { x: 0.8, y: 0.74, toX: 0.8, toY: 0.74 }, draw: null, fresh: true,
  }
  let [frame, last, stopped] = [0, 0, false]

  function step(ms) {
    // The first picture after a rest says nothing about how fast this device is.
    field.fresh = !last
    const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016)
    last = ms
    const { lamp, size, lit } = field
    const now = (field.now = stateAt(field.at, phone))
    const follow = 1 - Math.exp(-dt * 11)
    lamp.x += (lamp.toX - lamp.x) * follow
    lamp.y += (lamp.toY - lamp.y) * follow
    let busy = Math.abs(lamp.toX - lamp.x) + Math.abs(lamp.toY - lamp.y) > 0.0008
    // The lamp is only there at night.
    const strong = clamp(1 - (field.at - 0.45) / 0.5)
    let best = 0.3
    field.near = -1
    for (let i = 0; i < places.length; i++) {
      const at = strong > 0 && onScreen(places[i], now, size)
      let goal = 0
      if (at) {
        const [dx, dy] = [(at.left - lamp.x * size.width) / size.width, (at.foot - (SHEET.tall * at.metre) / 2 - lamp.y * size.height) / size.width]
        goal = strong * Math.exp(-(dx * dx + dy * dy * 1.6) / ((phone ? 2.6 : 1) * REACH * REACH * 0.5))
        // The name belongs to the glass that someone sees under the lamp: of all that stand there, the one in front. Right beside a glass counts too.
        const [aside, above] = [Math.abs(dx * size.width) / (SHEET.wide * at.metre), Math.abs(dy * size.width) / (SHEET.tall * at.metre)]
        const score = aside < 0.5 && above < 0.5 ? 1 + at.metre / size.height : aside < 0.62 && above < 0.75 ? goal * 0.9 : 0
        if (score > best) { best = score; field.near = i }
      }
      // Light comes quickly and goes slowly, so a moving hand leaves a trail.
      const change = (goal - lit[i]) * (1 - Math.exp(-dt * (goal > lit[i] ? 10 : 3.5)))
      lit[i] += change
      if (Math.abs(goal - lit[i]) > 0.01) busy = true
      else lit[i] = goal
    }
    onStep?.(field)
    field.draw?.(field)
    return busy
  }
  // Never more than about 60 pictures a second, also on a screen that could show 144.
  const loop = (ms) => { frame = 0; if (stopped) return; if ((last && ms - last < 12) || step(ms)) frame = requestAnimationFrame(loop); else last = 0 }

  return Object.assign(field, {
    // Until someone comes, the lamp stands still on a glass near the right side, and shows its name. It does not wander: a page that keeps moving
    // by itself is work for a weak phone, and in Chrome on Windows it can hold up the first scroll.
    stand() {
      const { size, lamp, now } = field, [x, y] = [0.8 * size.width, (now.ground + 0.02) * size.height]
      const all = places.map((one) => onScreen(one, now, size)).filter(Boolean).map((at) => ({ ...at, mid: at.foot - (SHEET.tall * at.metre) / 2 }))
      const best = all.toSorted((a, b) => Math.hypot(a.left - x, a.mid - y) - a.metre - Math.hypot(b.left - x, b.mid - y) + b.metre)[0]
      // Another glass can stand in front of its middle. Then the lamp stands on that one.
      const front = best && all.filter((at) => Math.abs(at.left - best.left) < (SHEET.wide * at.metre) / 2 && Math.abs(at.mid - best.mid) < (SHEET.tall * at.metre) / 2).toSorted((a, b) => b.metre - a.metre)[0]
      if (front) lamp.x = lamp.toX = front.left / size.width, lamp.y = lamp.toY = front.mid / size.height
    },
    wake() { if (!frame && !stopped) frame = requestAnimationFrame(loop) },
    // Draws once, at once: for the first picture. The lamp shines already.
    once() { const { draw } = field; field.draw = null; for (let i = 0; i < 39; i++) step(last + 50); field.draw = draw; step(last + 50); last = 0 },
    stop() { stopped = true; cancelAnimationFrame(frame) },
  })
}

const css = ([r, g, b], a = 1) => `rgb(${r | 0} ${g | 0} ${b | 0}/${a})`
const down = (c, y, tall, stops) => { const g = c.createLinearGradient(0, y, 0, y + tall); for (const [p, colour] of stops) g.addColorStop(p, colour); return g }
export const KINDS = [['#FFC987', '#FFF3DC'], ['#8FB2F5', '#EEF5FF'], ['#FFC987', '#FFF3DC'], null]

// The flat picture: the same place without depth in the glass. It is there before the 3D code has loaded, and stays where 3D is too much.
export function drawFlat(c, { places, own, examples, lit, now, size }, scale) {
  // Everything stands on whole points of the canvas: an edge between two points takes a processor several times longer.
  const [width, height] = [Math.round(size.width * scale), Math.round(size.height * scale)]
  if (c.canvas.width !== width || c.canvas.height !== height) Object.assign(c.canvas, { width, height })
  const seen = (at) => onScreen(at, now, { width, height })
  c.setTransform(1, 0, 0, 1, 0, 0)
  const ground = Math.round(height * now.ground)
  for (const [part, y, tall] of [[0, 0, ground], [1, ground, height - ground]]) {
    c.fillStyle = down(c, y, tall, coloursAt(now.time, part).map((colour, i) => [i / (COLOURS - 1), css(colour)]))
    c.fillRect(0, y, width, tall)
  }
  // One light for each kind, one point wide and high, stretched over every glass that has it.
  const lights = KINDS.map((kind) => kind && [down(c, 0, 1, [[0, kind[0]], [1, kind[1]]]), down(c, 0, 1, [[0, kind[1]], [1, kind[0]]])])
  const line = Math.max(1, Math.round(scale))
  const mine = seen({ x: 0, z: 0 })
  // The mirror first, then the glass. A mirror is the same glass upside down, and weaker.
  const glass = (at, { wide, tall }, fill, counts, alpha, up) => {
    const [x, l, t] = [Math.round(at.left - (wide * at.metre) / 2), Math.round(wide * at.metre), Math.round(tall * at.metre)]
    const y = Math.round(at.foot) - (up ? t : 0)
    if (x > width || x + l < 0 || y > height || l < 1 || t < 1) return
    c.globalAlpha = alpha
    // From `from` on, `far` wide: clear glass, and the light in it, which starts at the water.
    const shine = (from, far, kind, part) => {
      const high = Math.round(t * part)
      if (high < 1 || far < 1) return
      c.fillStyle = lights[kind][up ? 1 : 0]
      c.setTransform(far, 0, 0, t, x + from, y)
      c.fillRect(0, up ? 1 - high / t : 0, 1, high / t)
      c.setTransform(1, 0, 0, 1, 0, 0)
    }
    if (counts && fill > 0) {
      const all = counts.reduce((a, b) => a + b, 0), one = l / all, gone = one > 3 * scale ? one * 0.18 : 0
      let i = 0
      counts.forEach((many, kind) => { for (let k = 0; k < many; k++, i++) {
        const from = Math.round(i * one), far = Math.round((i + 1) * one - gone) - from
        c.fillStyle = 'rgb(214 230 255/.12)'; c.fillRect(x + from, y, far, t)
        if (kind !== 3) shine(from, far, kind, fill * (kind === 2 ? 0.5 : 1))
      } })
    } else {
      c.fillStyle = 'rgb(214 230 255/.13)'; c.fillRect(x, y, l, t)
      if (fill > 0.01) shine(0, l, 0, fill)
      c.fillStyle = 'rgb(240 246 255/.5)'
      for (const edge of [[x, y, l, line], [x, y + t - line, l, line], [x, y + line, line, t - 2 * line], [x + l - line, y + line, line, t - 2 * line]]) c.fillRect(...edge)
    }
  }
  const order = places.map((_, i) => i).sort((a, b) => places[a].z - places[b].z)
  let done = false
  const you = () => {
    done = true
    if (now.row) for (const { counts, ...other } of OTHERS) { const at = seen(other); if (at) { glass(at, LIGHT, now.row, counts, 0.18 * now.row, false); glass(at, LIGHT, now.row, counts, now.row, true) } }
    if (mine) { glass(mine, LIGHT, now.fill, null, 0.28, false); glass(mine, LIGHT, now.fill, null, 1, true) }
  }
  for (const i of order) {
    if (!done && places[i].z > 0) you()
    const at = seen(places[i])
    if (!at) continue
    const shown = reveal(places[i], now.all)
    const [counts, fill] = shown > 0 ? [examples[i], shown] : own[i] ? [own[i], 1] : [null, lit[i] * 0.85]
    const thin = clamp(at.metre / (0.02 * height))
    glass(at, SHEET, fill, counts, 0.26 * thin, false)
    glass(at, SHEET, fill, counts, 0.35 + 0.65 * thin, true)
  }
  if (!done) you()
  c.globalAlpha = 1
}

// The light goes out from the student's own glass, over the water, to the last PG.
export const reveal = ({ x, z }, all) => clamp((all * 1.45 - Math.hypot(x, z) / 62) * 3.2)
