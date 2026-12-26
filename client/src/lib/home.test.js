import { describe, expect, it } from 'vitest'
import { coloursAt, createField, reveal } from './field.js'
import { END, LIGHT, OTHERS, SCENES, SHEET, TIMES, exampleOf, momentAt, onScreen, placesOf, seenAt, sharpness, stateAt } from './home.js'

const COMPUTER = { width: 1440, height: 900 }
const steps = Array.from({ length: 811 }, (_, i) => i / 100)

describe('the way through the scenes', () => {
  it('never jumps, on a computer and on a phone', () => {
    for (const phone of [false, true]) steps.slice(1).forEach((at) => {
      const [a, b] = [stateAt(at - 0.01, phone), stateAt(at, phone)]
      expect(Math.abs(b.z - a.z) / a.z, `${at}`).toBeLessThan(0.05)
      expect(Math.abs(b.ground - a.ground)).toBeLessThan(0.01)
    })
  })

  it('shows the words of one scene at a time, and all of them where the Tab key goes', () => {
    for (const at of steps) expect(SCENES.filter((_, i) => seenAt(i, at) > 0).length, `${at}`).toBeLessThan(2)
    SCENES.forEach((at, i) => expect(seenAt(i, at)).toBe(1))
    expect(END).toBe(8.1)
  })

  it('leaves every scene long enough to read: more than half a screen of scroll', () => {
    SCENES.forEach((_, i) => expect(steps.filter((at) => seenAt(i, at) > 0.9).length, `${i}`).toBeGreaterThan(i === 0 ? 35 : i === 6 ? 40 : 49))
  })

  it('fills the glass only upwards once proof comes, and says the four moments in their order', () => {
    const fills = steps.filter((at) => at > 3.1).map((at) => stateAt(at).fill)
    expect(fills.every((v, i) => !i || v >= fills[i - 1])).toBe(true)
    expect(fills.at(-1)).toBe(1)
    const said = steps.filter((at) => seenAt(4, at) === 1).map((at) => momentAt(stateAt(at).fill))
    expect([...new Set(said)]).toEqual([0, 1, 2, 3])
    for (const m of [0, 1, 2, 3]) expect(said.filter((v) => v === m).length, `${m}`).toBeGreaterThan(25)
  })

  it('has the other students beside the glass on the screen, on a computer and on a phone', () => {
    for (const [phone, size] of [[false, COMPUTER], [true, { width: 390, height: 844 }], [true, { width: 360, height: 640 }]]) for (const other of [...OTHERS, { x: 0, z: 0 }]) {
      const { left, foot, metre } = onScreen(other, stateAt(SCENES[5], phone), size), half = (LIGHT.wide * metre) / 2
      expect(left - half, `${size.width}`).toBeGreaterThan(phone ? 0 : size.width * 0.44)
      expect(left + half).toBeLessThan(size.width)
      expect(foot + 40).toBeLessThan(size.height)
    }
  })
})

describe('where the PGs stand', () => {
  it('is always the same, for any number of them', () => {
    expect(placesOf(156)).toEqual(placesOf(156))
    for (const n of [0, 1, 12, 156, 400]) expect(placesOf(n)).toHaveLength(n)
  })

  it('leaves the way to the student’s own glass open, and no two PGs stand in each other', () => {
    const all = placesOf(156)
    for (const { x, z } of all) expect(Math.abs(x) - SHEET.wide / 2, `${x} ${z}`).toBeGreaterThan(z > -2 ? 2 : 0.9)
    for (const a of all) for (const b of all) if (a !== b && Math.abs(a.z - b.z) < 0.14) expect(Math.abs(a.x - b.x)).toBeGreaterThan(SHEET.wide)
  })

  it('keeps the near glass away from the words of the first screen', () => {
    for (const at of placesOf(156).map((one) => onScreen(one, stateAt(0), COMPUTER)).filter(Boolean)) {
      const [half, top] = [(SHEET.wide * at.metre) / 2, at.foot - SHEET.tall * at.metre]
      // The words end at 560, and the last line starts at 820.
      if (at.left + half > 0 && at.left - half < COMPUTER.width / 2) { expect(top).toBeGreaterThan(560); expect(at.foot).toBeLessThan(820) }
    }
  })

  it('puts the student’s glass where the words are not', () => {
    for (const i of [1, 2, 3, 4]) {
      const at = onScreen({ x: 0, z: 0 }, stateAt(SCENES[i]), COMPUTER)
      expect(at.left - (LIGHT.wide * at.metre) / 2).toBeGreaterThan(COMPUTER.width * 0.6)
      expect(at.foot - LIGHT.tall * at.metre).toBeGreaterThan(84)
      expect(at.foot).toBeLessThan(COMPUTER.height)
    }
    expect(onScreen({ x: 0, z: 20 }, stateAt(0), COMPUTER)).toBeNull()
  })
})

describe('how heavy the picture is', () => {
  it('never draws more points than it may, however large or sharp the screen is', () => {
    const was = globalThis.window
    for (const [width, height, devicePixelRatio] of [[390, 844, 3], [1440, 900, 1], [1707, 898, 1.5], [3840, 2160, 2]]) {
      globalThis.window = { devicePixelRatio }
      const s = sharpness({ width, height }, 1.8)
      expect(s).toBeLessThanOrEqual(Math.min(devicePixelRatio, 1.5))
      expect(width * height * s * s).toBeLessThanOrEqual(1_800_001)
    }
    globalThis.window = was
  })
})

describe('the light', () => {
  it('has a colour for every time, also exactly on the last one', () => {
    for (const time of [0, 0.5, TIMES.length - 1]) for (const part of [0, 1]) expect(coloursAt(time, part).flat().every((v) => v >= 0 && v <= 255)).toBe(true)
  })

  it('makes up between 3 and 9 students for an example, and never a minus', () => {
    for (let i = 0; i < 400; i++) { const counts = exampleOf(i), all = counts.reduce((a, b) => a + b); expect(all).toBeGreaterThan(2); expect(all).toBeLessThan(10); expect(Math.min(...counts)).toBeGreaterThanOrEqual(0) }
  })

  it('reaches every PG by the end, the near ones first', () => {
    const all = placesOf(156)
    expect(all.every((at) => reveal(at, 0) === 0 && reveal(at, 1) === 1)).toBe(true)
    expect(reveal({ x: 2, z: 0 }, 0.3)).toBeGreaterThan(reveal({ x: 2, z: -40 }, 0.3))
  })

  it('follows the lamp at night, says the name under it, and rests when nothing moves', () => {
    const [frames, was] = [[], globalThis.requestAnimationFrame]
    globalThis.requestAnimationFrame = (f) => frames.push(f)
    globalThis.cancelAnimationFrame = () => {}
    const places = placesOf(156)
    const field = createField({ places, own: places.map(() => null), phone: false })
    field.size = COMPUTER
    // Before anyone comes, it stands on a glass and says its name.
    field.stand()
    field.once()
    expect(field.near).toBeGreaterThanOrEqual(0)
    // Wherever the lamp is, the name is that of the glass in front, never of one that is hidden behind it.
    for (const [x, y] of [[field.lamp.x, field.lamp.y], [0.8, 0.74], [0.9, 0.76], [0.15, 0.74], [0.5, 0.74], [0.97, 0.75]]) {
      Object.assign(field.lamp, { x, y, toX: x, toY: y })
      field.once()
      const there = places.map((one, i) => ({ i, ...onScreen(one, field.now, COMPUTER) })).filter((at) => at.metre && Math.abs(at.left - x * 1440) < (SHEET.wide * at.metre) / 2 && Math.abs(at.foot - (SHEET.tall * at.metre) / 2 - y * 900) < (SHEET.tall * at.metre) / 2)
      if (there.length) expect(field.near, `${x} ${y}`).toBe(there.toSorted((a, b) => b.metre - a.metre)[0].i)
    }
    const at = onScreen(places[0], field.now, COMPUTER)
    Object.assign(field.lamp, { toX: at.left / 1440, toY: (at.foot - (SHEET.tall * at.metre) / 2) / 900 })
    field.wake()
    let n = 0
    while (frames.length && n < 2000) { frames.shift()(n * 16); n++ }
    expect(field.lit[0]).toBeGreaterThan(0.8)
    expect(field.near).toBe(0)
    expect(n).toBeGreaterThan(20)
    expect(n).toBeLessThan(600)
    // In the morning there is no lamp, and no name.
    field.at = 4
    field.wake()
    while (frames.length && n < 4000) { frames.shift()(n * 16); n++ }
    expect([field.near, Math.max(...field.lit)]).toEqual([-1, 0])
    globalThis.requestAnimationFrame = was
  })
})
