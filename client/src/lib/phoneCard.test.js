import { describe, expect, it } from 'vitest'
import { fit } from './light.js'
import { LEAST_TALL, cardScene } from './phoneCard.js'

const twelve = Array(12).fill({ kind: 'onTime', fill: 1 })
// design/light/find-phone and find-phone-small: one line for the name (20 + 32), two lines at the bottom (50 + 20).
const LARGE = { width: 350, height: 424, top: 52, under: 70 }
const SMALL = { width: 320, height: 376, top: 52, under: 70 }

describe('the card of a PG on a phone', () => {
  it('has its waterline and its panes where the pictures have them', () => {
    expect(cardScene(LARGE)).toMatchObject({ ground: 305, tall: 187 })
    expect(cardScene(SMALL)).toMatchObject({ ground: 271, tall: 165 })
    for (const size of [LARGE, SMALL]) {
      const { pane, left, width } = fit(twelve, cardScene(size), 3)
      expect(pane).toBeCloseTo(17, 0)
      expect(left + width / 2).toBeCloseTo(size.width / 2, 0)
    }
    expect([8, 5, 24].map((n) => Math.round(fit(Array(n).fill(twelve[0]), cardScene(LARGE), 3).pane))).toEqual([25, 25, 8])
  })
  it('makes the panes shorter for a long name, and never touches it', () => {
    const { ground, tall } = cardScene({ ...LARGE, top: 128 })
    expect(ground - tall).toBeGreaterThanOrEqual(128 + 16)
    expect(tall).toBeLessThan(187)
    // The style of the card keeps room for the shortest panes. Even without it, they never disappear.
    expect(cardScene({ ...LARGE, top: 260 }).tall).toBe(LEAST_TALL)
  })
  it('raises the water when there are more words in it', () => {
    const { ground } = cardScene({ ...SMALL, under: 116 })
    expect(376 - ground).toBeGreaterThanOrEqual(116 + 12)
  })
  it('knows how far down the name stands on the sky, in few steps, so that a sky is worked out once', () => {
    expect([52, 54, 84].map((top) => cardScene({ ...LARGE, top }).until)).toEqual([0.2, 0.2, 0.3])
    expect(cardScene({ ...LARGE, top: 400 }).until).toBe(1)
  })
})
