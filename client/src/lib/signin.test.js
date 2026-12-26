import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import { LIGHT, PROBLEMS, nextOf, paneOf, stepOf, wayOf, wrongOf } from './signin.js'

const at = (search, adult = false) => stepOf(new URLSearchParams(search), adult)

describe('the steps of the sign-in', () => {
  it('follows the address', () => {
    expect([at(''), at('step=1'), at('step=2', true)]).toEqual(['start', 'age', 'keep'])
    expect(at('next=%2Fme&problem=cancelled')).toBe('start')
  })

  it('never opens the second step without the answer to the first', () => {
    expect(at('step=2')).toBe('age')
  })

  it('opens the first step when Google found no record, and goes on from there', () => {
    expect(at('problem=no_record')).toBe('age')
    expect(at('problem=no_record&step=2', true)).toBe('keep')
  })

  it('puts more light in the pane with each step, and is never full before someone is in', () => {
    expect(LIGHT.start).toBeLessThan(LIGHT.age)
    expect(LIGHT.age).toBeLessThan(LIGHT.keep)
    expect(LIGHT.keep).toBeLessThan(LIGHT.going)
    expect(LIGHT.going).toBeLessThan(1)
    expect(LIGHT.in).toBe(1)
  })
})

it('leaves a way back out that the server would refuse', () => {
  const after = (next) => nextOf(new URLSearchParams({ next }))
  expect(after('/me/rent?month=2026-12')).toBe('/me/rent?month=2026-12')
  expect(after(`/pgs?q=${encodeURIComponent('ल'.repeat(100))}`)).toBeUndefined()
  expect([after(''), nextOf(new URLSearchParams())]).toEqual([undefined, undefined])
})

it('sends somebody who is in only to a page of this site', () => {
  const way = (next) => wayOf(new URLSearchParams({ next }), 'https://amanat.example')
  expect(way('/pgs/new?x=1#top')).toBe('/pgs/new?x=1#top')
  expect(wayOf(new URLSearchParams(), 'https://amanat.example')).toBe('/me')
  for (const bad of ['', 'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)', '/.//evil.example', '/x/..//evil.example', '/%2e//evil.example', '/x/%2E%2e/\\evil.example', '//', '/signin?next=/signin']) expect([bad, way(bad)]).toEqual([bad, '/me'])
})

it('says the true cause of a fault', () => {
  expect(wrongOf({ status: 0, code: 'offline' })).toBe('signin.offline')
  expect(wrongOf({ status: 429, code: 'too_many' })).toBe('common.tooMany')
  expect(wrongOf({ status: 503, code: 'google_off' })).toBe('signin.google_off')
  expect(wrongOf({ status: 503, code: 'google_elsewhere' })).toBe('signin.google_elsewhere')
  // What happened just now counts more than what the address still says.
  expect(wrongOf({ status: 500, code: 'server' }, 'expired')).toBe('signin.failed')
  expect(wrongOf(null, 'expired')).toBe('signin.expired')
  expect([wrongOf(null, null), wrongOf(null, 'something else')]).toEqual([undefined, undefined])
  for (const words of Object.values(PROBLEMS)) expect(en.signin[words]).toBeTruthy()
})

describe('the place of the pane', () => {
  it('is that of the pictures at 1440 x 900', () => {
    const { left, width, tall } = paneOf({ step: 'keep', ground: 684, column: { left: 56, width: 1328 }, phone: false })
    expect([Math.round(left), Math.round(width), Math.round(tall)]).toEqual([1046, 164, 479])
  })

  it('ends with the column on a phone, and gets shorter on a low screen', () => {
    const column = { left: 20, width: 350 }
    const [high, low] = [424, 364].map((ground) => paneOf({ step: 'start', ground, column, phone: true }))
    expect([high.left, high.width, Math.round(high.tall)]).toEqual([294, 76, 297])
    expect(low.tall).toBeLessThan(high.tall)
    expect(low.width).toBe(high.width)
    expect(paneOf({ step: 'keep', ground: 192, column, phone: true }).tall).toBeGreaterThan(120)
  })
})
