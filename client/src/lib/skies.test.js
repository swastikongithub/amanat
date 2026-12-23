import { expect, it } from 'vitest'
import { SKIES, contrast, readable, shades, skyVars } from './skies.js'

const lowest = (picked) => {
  const { colours, on } = readable(picked)
  return Math.min(...shades(colours).map((shade) => contrast(shade, on)))
}

it('keeps text readable on every gradient of the site', () => {
  for (const [name, colours] of Object.entries(SKIES)) expect(lowest(colours), name).toBeGreaterThanOrEqual(4.5)
})

it('keeps text readable on 300 random gradients', () => {
  // A fixed list of "random" numbers, so a failure can be repeated.
  let seed = 7
  const next = () => { seed = (seed * 48271) % 2147483647; return seed }
  const colour = () => `#${(next() % 0x1000000).toString(16).padStart(6, '0')}`
  for (let i = 0; i < 300; i++) {
    const picked = [colour(), colour(), colour()]
    expect(lowest(picked), picked.join()).toBeGreaterThanOrEqual(4.5)
  }
})

it('leaves colours alone when text already reads well', () => {
  expect(readable(SKIES.Sky)).toMatchObject({ softened: false, colours: SKIES.Sky.map((c) => c.toLowerCase()) })
  expect(skyVars(SKIES.Night)['--on']).toBe('#FDFDFF')
})
