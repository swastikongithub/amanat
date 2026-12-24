import { beforeAll, expect, it, vi } from 'vitest'

let motion
const reduced = { matches: false, addEventListener() {} }
beforeAll(async () => { vi.stubGlobal('matchMedia', () => reduced); motion = await import('./motion.js') })

it('starts at once, slows down for a long time, and never goes back', () => {
  const { calm } = motion
  expect([calm(-1), calm(0), calm(1), calm(2)]).toEqual([0, 0, 1, 1])
  // Two points of cubic-bezier(.2, 0, 0, 1), worked out by hand for t = 0.5 and t = 0.8.
  expect(calm(0.2)).toBeCloseTo(0.5, 3)
  expect(calm(0.5312)).toBeCloseTo(0.896, 3)
  for (let x = 0; x < 1; x += 0.02) expect(calm(x + 0.02)).toBeGreaterThanOrEqual(calm(x))
})

it('lets the light climb pane by pane, from wherever it stands', () => {
  const { climb } = motion
  const up = climb([0, 0, 0], [1, 1, 0.4])
  expect(up(0)).toEqual([0, 0, 0])
  const half = up(0.3)
  expect(half[0]).toBeGreaterThan(half[1])
  expect(half[1]).toBeGreaterThan(half[2])
  expect(up(1)).toEqual([1, 1, 0.4])
  // Sent somewhere else halfway: no jump, and a pane that stays does not move.
  const down = climb([half[0], 1, half[2]], [0, 1, 0])
  expect(down(0)).toEqual([half[0], 1, half[2]])
  expect(down(0.5)[1]).toBe(1)
  expect(down(1)).toEqual([0, 1, 0])
})

it('has no lengths with reduced motion: everything is simply there', () => {
  expect(motion.seconds('rise')).toBe(0.7)
  reduced.matches = true
  expect(motion.seconds('rise')).toBe(0)
  const seen = []
  motion.play('rise', (part) => seen.push(part))
  expect(seen).toEqual([1])
})

it('lets the sky drift only where frames arrive in time', () => {
  const tell = (gaps) => {
    let [draw, now, answer] = [null, 1, 'still counting']
    vi.stubGlobal('requestAnimationFrame', (f) => { draw = f; return 1 })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    motion.keepsUp((good) => { answer = good })
    for (const gap of [0, ...gaps]) { const next = draw; draw = null; now += gap; next?.(now) }
    return answer
  }
  expect(tell(Array(39).fill(16))).toBe('still counting')
  expect(tell(Array(40).fill(16))).toBe(true)
  expect(tell([...Array(4).fill(90), ...Array(36).fill(8)])).toBe(true)
  // It gives up after the fifth late frame, and does not hold up a slow device for longer.
  expect(tell(Array(5).fill(33))).toBe(false)
})
