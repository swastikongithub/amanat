import { describe, expect, it } from 'vitest'
import { fit, panesOf } from './light.js'
import { casesOf, phoneSceneOf, roomOf, sceneOf, spread } from './pgScene.js'

const computer = (change = {}) => { const all = { width: 1440, height: 812, top: 438, under: 104, side: 56, wide: true, letter: 76, count: 12, ...change }; return sceneOf({ ...all, ...roomOf({ ...all, under: true }) }) }
const tablet = (change = {}) => { const all = { width: 820, height: 900, top: 330, under: 90, side: 32, wide: false, count: 12, ...change }; return sceneOf({ ...all, ...roomOf({ ...all, under: true }) }) }

describe('the first screen of one PG', () => {
  it('has the sizes of the pictures', () => {
    expect(computer()).toMatchObject({ ground: 586, left: 566, width: 614, tall: 392 })
  })

  it('puts the panes below the text on a tablet', () => {
    expect(tablet()).toMatchObject({ ground: 710, left: 32, tall: 360 })
  })

  it('keeps the waterline on a low window, and room for the line above the panes', () => {
    const { ground, tall } = computer({ width: 1366, height: 680, under: 88, low: true })
    expect(ground).toBe(496)
    expect(ground - tall).toBeGreaterThanOrEqual(146)
  })

  it('stays inside the text and the names of the sections at every width', () => {
    for (const width of [1041, 1100, 1280, 1366, 1440, 1920, 2560]) {
      const letter = Math.min(76, 40.34 + 0.024762 * width)
      const { left, width: room } = computer({ width, letter })
      const edge = Math.max(0, (width - 1440) / 2)
      expect(left).toBeGreaterThan(edge + 56 + letter * 5.97)
      expect(left + room).toBeLessThanOrEqual(width - edge - 160)
      expect(room).toBeGreaterThan(300)
    }
  })

  it('starts a few panes at the left edge of a tablet, and gives the clear sheet the whole width', () => {
    expect(tablet({ count: 3 })).toMatchObject({ left: 32, width: 160 })
    expect(tablet({ count: 0 })).toMatchObject({ left: 32, width: 756 })
  })

  it('never makes the panes too short to read', () => expect(tablet({ top: 680 }).tall).toBe(112))
})

describe('the first screen of one PG on a phone', () => {
  // height: from the top of the window to the bar. first: the part of the white sheet that is in view. The numbers are those of the pictures.
  const at = (change = {}) => phoneSceneOf({ width: 390, height: 618, top: 200, first: 136, side: 20, count: 12, ...change })
  const top = ({ ground, tall }) => ground - tall

  it('has the sizes of the pictures', () => {
    expect(at()).toMatchObject({ ground: 424, tall: 180, sheet: 460, left: 20, width: 350 })
    expect(at({ width: 360, height: 558 })).toMatchObject({ ground: 376, tall: 136, sheet: 412, width: 320 })
  })

  it('only makes the panes shorter on a low window, never below 120, and then the gaps smaller', () => {
    for (const height of [700, 618, 580, 558, 540, 520, 480, 400]) {
      const scene = at({ height })
      expect(scene.tall).toBeGreaterThanOrEqual(120)
      expect(top(scene) - 200).toBeGreaterThanOrEqual(28)
    }
    expect(at({ height: 400 })).toMatchObject({ tall: 120, ground: 348 })
  })

  it('keeps the first part of the white sheet above the bar, as long as the panes can be read', () => {
    for (const height of [530, 558, 618, 698, 850]) expect(at({ height }).sheet + 136).toBeLessThanOrEqual(height - 10)
  })

  it('gives a tall phone taller panes up to a limit, and shows more of the white page after that', () => {
    expect(at({ height: 698 }).tall).toBeGreaterThan(at().tall)
    const tall = at({ height: 1000 })
    expect(tall.tall).toBe(340)
    expect(tall.sheet + 136).toBeLessThan(1000 - 100)
  })

  it('keeps every light inside the side margins and clear of the words above and the sheet below, for any number of students', () => {
    for (const [width, height] of [[390, 618], [360, 558], [320, 486]]) {
      for (const top of [152, 200, 248]) {
        for (let count = 0; count <= 24; count++) {
          const scene = at({ width, height, top, count })
          const place = fit(count ? Array(count).fill({}) : null, scene, 3)
          const last = place.left + place.at(Math.max(0, count - 1)) + place.pane
          const where = `${width} x ${height}, words to ${top}, ${count} panes`
          expect(place.left, where).toBeGreaterThanOrEqual(20)
          expect(last, where).toBeLessThanOrEqual(width - 20 + 0.01)
          expect(place.top - top, where).toBeGreaterThanOrEqual(27)
          expect(scene.sheet - place.ground, where).toBeGreaterThanOrEqual(35)
          // Beside each other, never over each other.
          if (count > 1) expect(place.at(1), where).toBeGreaterThan(place.pane)
        }
      }
    }
  })

  it('starts a few panes at the left edge, and gives the clear sheet the whole width', () => {
    expect(at({ count: 3 })).toMatchObject({ left: 20, width: 168 })
    expect(at({ count: 0 })).toMatchObject({ left: 20, width: 350 })
  })
})

describe('the words under the panes', () => {
  it('stand in the middle of their group when there is room', () => expect(spread([100, 200], [40, 20], 0, 300)).toEqual([80, 190]))

  it('make room for each other, and stay inside', () => {
    const [from, to] = [22, 368]
    const widths = [55, 26, 30, 36]
    const left = spread([140, 296, 338, 360], widths, from, to)
    left.forEach((x, i) => {
      expect(x).toBeGreaterThanOrEqual(i ? left[i - 1] + widths[i - 1] + 12 : from)
      expect(x + widths[i]).toBeLessThanOrEqual(to)
    })
  })
})

describe('the student behind a pane', () => {
  const line = (paid, back, days) => ({ year: '2026', paid, back, ...(days && { days }) })

  it('is the one that the light shows, also when accepted deductions change the order of the points', () => {
    const lines = [line(100, 100, 12), line(100, 100, 41), line(100, 40), line(100, 60), line(100, 0)]
    const record = { cases: 5, onTime: 1, late: 1, part: 2, none: 1, lines, parts: [0.4, 0.6] }
    const [cases, panes] = [casesOf(record), panesOf(record)]
    expect(cases.map((c) => c.kind)).toEqual(panes.map((p) => p.kind))
    expect(cases.slice(2, 4).map((c) => c.back / c.paid)).toEqual(panes.slice(2, 4).map((p) => p.fill))
  })

  it('is not told below 5 cases', () => {
    expect(casesOf({ cases: 4, onTime: 3, late: 0, part: 0, none: 1 })).toBeNull()
    expect(casesOf(undefined)).toBeNull()
  })
})
