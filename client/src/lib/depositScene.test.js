import { expect, it } from 'vitest'
import { depositSceneOf } from './depositScene.js'

it('stands as in deposit-computer', () => {
  expect(depositSceneOf({ width: 1440, height: 812, top: 462, side: 56, water: 160, count: 12, wide: true })).toMatchObject({ ground: 652, height: 812, tall: 340, left: 900, width: 470 })
})
it('stands as in deposit-phone and deposit-phone-small', () => {
  expect(depositSceneOf({ width: 390, height: 634, top: 228, side: 20, water: 130, count: 12, phone: true })).toMatchObject({ ground: 436, sheet: 566, tall: 172, left: 20, width: 350 })
  expect(depositSceneOf({ width: 360, height: 574, top: 228, side: 20, water: 130, count: 12, phone: true })).toMatchObject({ ground: 376, sheet: 506, tall: 120, width: 320 })
})
it('never lets words and glass touch, however low the window or large the text', () => {
  for (const top of [180, 300, 520, 900]) {
    for (const about of [{ width: 360, height: 420, water: 130, phone: true }, { width: 820, height: 600, water: 236 }]) {
      const s = depositSceneOf({ ...about, side: 20, count: 5, top })
      expect(s.ground - s.tall - top).toBeGreaterThanOrEqual(28)
      expect(s.tall).toBeGreaterThanOrEqual(120)
    }
    expect(depositSceneOf({ width: 1280, height: 632, side: 56, count: 5, top, water: 160, wide: true }).ground).toBeGreaterThan(top)
  }
})
