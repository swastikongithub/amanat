import { expect, it } from 'vitest'
import { BY_DATE, pickSky } from './sky.js'
import { GLOW, GLOW_REACH, PG_SKIES, SKIES, TEXT_UNTIL, WATER_TEXT, contrast, fade, isLight, lit, ownSky, ramp, readable, shownSky, skiesOf, skyClass, skyOf, cssSky, flatSky } from './skies.js'

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

// The worst place where text can stand: on every height, away from the glow and in the middle of it, and in the water
// over the reflection of a lit pane.
function lowest(sky, until = TEXT_UNTIL) {
  const { above, below, glow, reflection, on } = readable(sky, until)
  const [up, down] = [ramp(above), ramp(below)]
  const found = []
  for (let p = 0; p <= until; p += 0.01) for (const amount of [0, GLOW * fade((1 - p) / GLOW_REACH)]) found.push(contrast(lit(up(p), rgb(glow), amount), rgb(on)))
  for (let p = WATER_TEXT; p <= 1; p += 0.01) for (const amount of [0, reflection]) found.push(contrast(down(p).map((v, i) => v + (rgb('#FFE6BE')[i] - v) * amount), [255, 255, 255]))
  return Math.min(...found)
}

// A fixed list of "random" colours, so a failure can be repeated.
let seed = 7
const colour = () => { seed = (seed * 48271) % 2147483647; return `#${(seed % 0x1000000).toString(16).padStart(6, '0')}` }

it('keeps text readable on every sky of the site, wherever a screen ends its text', () => {
  for (const [name, sky] of Object.entries(SKIES)) for (const until of [0.25, 0.5, TEXT_UNTIL]) expect(lowest(sky, until), `${name} ${until}`).toBeGreaterThanOrEqual(4.49)
})

it('knows the light skies, where a control looks as it does on white', () => {
  expect(Object.keys(SKIES).filter((name) => isLight(readable(SKIES[name], TEXT_UNTIL)))).toEqual(['Dawn', 'Soft morning', 'Morning'])
  expect([SKIES.Dusk, SKIES.Morning].map((sky) => skyClass(readable(sky, TEXT_UNTIL)))).toEqual(['on-sky', 'on-sky light-sky'])
})

it('keeps text readable on 300 random skies', () => {
  for (let i = 0; i < 300; i++) {
    const picked = [colour(), colour(), colour()]
    expect(lowest(ownSky(picked)), picked.join()).toBeGreaterThanOrEqual(4.49)
    // Pages that are not redesigned have text all the way down.
    const flat = flatSky(ownSky(picked))
    for (const shade of cssSky(flat).match(/#\w{6}/g)) expect(contrast(rgb(shade), rgb(flat.on)), picked.join()).toBeGreaterThanOrEqual(4.49)
  }
})

it('always gives a sky, also where no change makes the text read everywhere', () => {
  for (const name of PG_SKIES) {
    for (const until of [0, 0.5, 0.9, 1]) for (const near of [0, 0.3, 1]) {
      const { above, below, on } = readable(SKIES[name], until, near)
      expect([above.length > 1, below.length > 1, on.length], `${name} ${until} ${near}`).toEqual([true, true, 7])
    }
  }
})

it('leaves a sky alone when text already reads well, and otherwise moves its light before it changes its colours', () => {
  expect(readable(SKIES.Night)).toMatchObject({ above: SKIES.Night.above, on: '#FFFFFF', softened: false })
  expect(readable(SKIES['Soft morning'])).toMatchObject({ above: SKIES['Soft morning'].above, on: '#0B1634', softened: false })
  const dusk = readable(SKIES.Dusk)
  expect(dusk.softened).toBe(true)
  expect(dusk.above.map(([, c]) => c)).toEqual(SKIES.Dusk.above.map(([, c]) => c))
})

it('never leaves the range of the two stops around a height, so a sky has no odd colours', () => {
  for (const { above } of Object.values(SKIES)) {
    const at = ramp(above)
    above.forEach(([p, c], i) => {
      expect(at(p).map(Math.round)).toEqual(rgb(c))
      if (!i) return
      const [low, high] = [rgb(above[i - 1][1]), rgb(c)]
      at((above[i - 1][0] + p) / 2).forEach((v, ch) => { expect(v).toBeGreaterThanOrEqual(Math.min(low[ch], high[ch]) - 0.01); expect(v).toBeLessThanOrEqual(Math.max(low[ch], high[ch]) + 0.01) })
    })
  }
})

it('gives each PG one sky for good, spread over all six, and never the ones that mean something', () => {
  const ids = Array.from({ length: 600 }, (_, i) => (0x6b2cbf933e6d + i).toString(16).padEnd(24, '0'))
  const count = Map.groupBy(ids, skyOf)
  expect([...count.keys()].sort()).toEqual([...PG_SKIES].sort())
  for (const list of count.values()) expect(list.length).toBeGreaterThan(60)
  expect(PG_SKIES).not.toContain('Ember')
  expect(PG_SKIES).not.toContain('Morning')
})

it('never shows two neighbours in a list under the same sky, and a link carries what was shown', () => {
  const same = Array(5).fill('6b2cbf933e6d2ec121233ed6')
  for (const ids of [same, Array.from({ length: 200 }, (_, i) => `pg${i}`)]) {
    const shown = skiesOf(ids)
    shown.forEach((sky, i) => { if (i) expect(sky).not.toBe(shown[i - 1]); if (!i || skyOf(ids[i]) !== shown[i - 1]) expect(sky).toBe(skyOf(ids[i])) })
  }
  expect(shownSky({ sky: 'Teal' }, same[0])).toBe('Teal')
  for (const state of [null, undefined, { sky: 'Ember' }, { sky: 7 }]) expect(shownSky(state, same[0])).toBe(skyOf(same[0]))
})

it('keeps late on Ember, uses what a student picked, and treats an old name as "By date"', () => {
  const mix = ['#112233', '#445566', '#778899']
  for (const name of [...PG_SKIES, 'By date', 'Lilac']) expect(pickSky({ name }, 'Ember')).toBe(SKIES.Ember)
  expect(pickSky({ name: 'Plum' }, 'Morning')).toBe(SKIES.Plum)
  expect(pickSky({ name: 'My colours', colours: mix }, 'Dusk')).toEqual(ownSky(mix))
  for (const background of [{ name: 'By date' }, { name: 'First light' }, { name: 'Sky' }, undefined]) for (const name of BY_DATE) expect(pickSky(background, name)).toBe(SKIES[name])
})

it('gives the same object for the same sky, so that a picture is not drawn again', () => {
  const mix = ['#112233', '#445566', '#778899']
  expect(ownSky([...mix])).toBe(ownSky(mix))
  expect(readable(SKIES.Dusk, 0.5, 0.1)).toBe(readable(SKIES.Dusk, 0.5, 0.1))
  expect(readable(SKIES.Dusk, 0.5)).not.toBe(readable(SKIES.Dusk, 0.6))
})
