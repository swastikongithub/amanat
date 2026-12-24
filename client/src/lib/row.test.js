import { describe, expect, it } from 'vitest'
import { byWalk, glide, landing, resist, rowOf, slide, stageOf, startOf } from './row.js'

const pgs = (...walks) => walks.map((walkMinutes, i) => ({ id: `id${i}`, name: `Test PG ${i}`, walkMinutes }))
const COMPUTER = { width: 1440, height: 812, top: 144, under: 240 }
const PHONE = { width: 390, height: 724, top: 140, under: 278 }
const same = (n, wide = 484, slot = 120) => Array.from({ length: n }, () => ({ wide, slot }))

describe('the order of the row', () => {
  it('goes by walking time, then by name, with unknown walks last', () => {
    expect(byWalk(pgs(9, undefined, 3, 9, null)).map((pg) => pg.id)).toEqual(['id2', 'id0', 'id3', 'id1', 'id4'])
  })

  it('opens with the third PG, or with the one chosen before', () => {
    const list = pgs(1, 2, 3, 4)
    expect(startOf(list)).toBe(2)
    expect(startOf(list, 'id0')).toBe(0)
    expect(startOf(list, 'gone')).toBe(2)
    expect([startOf(pgs(1)), startOf(pgs(1, 2)), startOf([])]).toEqual([0, 1, 0])
  })
})

describe('the places on the first screen', () => {
  it('are those of the pictures', () => {
    expect(stageOf(COMPUTER)).toMatchObject({ ground: 572, words: 592, centre: 694, big: { tall: 336, most: 33 }, small: { tall: 118, most: 11 }, arrows: { back: 381, next: 959, top: 488 } })
    expect(stageOf({ ...COMPUTER, sheets: true })).toMatchObject({ ground: 572, centre: 640, room: 420, small: { room: 92, tall: 118 } })
    expect(stageOf(PHONE)).toMatchObject({ ground: 446, left: 22, step: 344, big: { tall: 262, most: 20 } })
  })

  it('make the panes shorter on a low screen, and leave the words their room', () => {
    for (const [size, room] of [[{ ...COMPUTER, width: 1366, height: 680 }, 32], [{ ...COMPUTER, width: 1280, height: 632 }, 32], [{ ...PHONE, width: 360, height: 520, under: 250 }, 16]]) {
      const { ground, big } = stageOf(size)
      expect(size.height - ground).toBeGreaterThanOrEqual(size.under)
      expect(ground - big.tall).toBeGreaterThanOrEqual(size.top + room)
    }
  })
})

describe('the row on a computer', () => {
  const stage = stageOf(COMPUTER)
  const row = rowOf(same(200), stage)

  it('has the chosen PG at the centre, and nobody lies on anybody', () => {
    for (const k of [0, 1, 2, 7, 198, 199]) {
      expect(row.x(k, k)).toBe(stage.centre)
      const xs = Array.from({ length: 200 }, (_, i) => row.x(i, k)).filter((x) => x !== undefined)
      expect(xs.length).toBeLessThanOrEqual(17)
      xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeGreaterThanOrEqual(120))
    }
  })

  it('begins and ends at the edge of the page when all of one side fit', () => {
    expect(row.x(0, 2) - 60).toBeCloseTo(76)
    expect(row.x(199, 197) + 60).toBeCloseTo(1364)
  })

  it('moves without a jump', () => {
    for (let at = 0; at < 5; at += 0.05) for (let i = 0; i < 6; i++) expect(Math.abs(row.x(i, at + 0.05) - row.x(i, at))).toBeLessThan(30)
  })
})

it('on a phone the next PG looks in at the right, and the one before is out of sight', () => {
  const row = rowOf(same(5, 295), stageOf(PHONE))
  expect(row.x(2, 2) - 295 / 2).toBe(22)
  expect(row.x(3, 2) - 295 / 2).toBe(366)
  expect(row.x(1, 2) + 295 / 2).toBeLessThan(0)
})

describe('a finger on the row', () => {
  for (const [name, size, wide] of [['computer', COMPUTER, 484], ['phone', PHONE, 295]]) {
    const row = rowOf(same(9, wide), stageOf(size))
    it(`keeps the PG exactly under it on a ${name}, there and back`, () => {
      for (const dx of [-250, -80, -7, 7, 80, 250]) {
        const { at, over } = slide(row, 4, 4, dx)
        expect(over).toBe(0)
        expect(row.x(4, at) - row.x(4, 4)).toBeCloseTo(dx, 5)
        expect(slide(row, 4, at, -dx).at).toBeCloseTo(4, 5)
      }
    })
  }

  it('gives way less and less past the first and the last PG', () => {
    const row = rowOf(same(3), stageOf(COMPUTER))
    expect(slide(row, 0, 0, 90)).toEqual({ at: 0, over: 90 })
    expect(slide(row, 2, 2, -90)).toEqual({ at: 2, over: -90 })
    expect(slide(rowOf(same(1), stageOf(COMPUTER)), 0, 0, -50)).toEqual({ at: 0, over: -50 })
    expect(resist(90)).toBeLessThan(90 / 2)
    expect(resist(-9000)).toBeGreaterThan(-48)
  })

  it('comes to rest on one PG: the nearest, or the next after a flick', () => {
    expect([landing(2.4, 0, 9), landing(2.6, 0, 9), landing(2.1, 2, 9), landing(2.9, -2, 9)]).toEqual([2, 3, 3, 2])
    expect([landing(0, -8, 9), landing(8.9, 20, 9), landing(3, 900, 9)]).toEqual([0, 9, 5])
    // On a phone, one swipe is one PG, however hard, also when it catches a row that is still moving.
    expect([landing(2.5, 900, 9, 2), landing(1.9, -900, 9, 3), landing(8.6, 900, 9, 9), landing(0.4, -900, 9, 0)]).toEqual([3, 2, 9, 0])
  })

  it('goes on at the speed it had, and never goes too far', () => {
    const way = glide(2.3, 3, 5, 0.35)
    expect(way(0).at).toBe(2.3)
    expect(way(0).speed).toBeCloseTo(5)
    expect(way(1)).toEqual({ at: 3, speed: 0 })
    for (const speed of [0, 5, 90]) for (let p = 0; p <= 1; p += 0.05) expect(glide(2.3, 3, speed, 0.35)(p).at).toBeLessThanOrEqual(3 + 1e-9)
    expect(glide(2, 2, 0, 0)(1)).toEqual({ at: 2, speed: 0 })
  })
})
