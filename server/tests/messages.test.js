import { describe, expect, it } from 'vitest'
import { checkTemplate, fillTemplate, usable } from '../src/domain/messages.js'

const facts = { pg: 'Test PG 1', deposit: '₹14,000', last_day: '31 May 2027' }

describe('filling a message', () => {
  it('puts the facts in their places, also in Hindi and Punjabi', () => {
    expect(fillTemplate('{{pg}}: {{deposit}}, {{ last_day }}.', facts)).toBe('Test PG 1: ₹14,000, 31 May 2027.')
    expect(fillTemplate('पीजी {{pg}}, ਪੀਜੀ {{pg}}', facts)).toBe('पीजी Test PG 1, ਪੀਜੀ Test PG 1')
  })
  it('treats a fact as text, even if it looks like a place', () => {
    expect(fillTemplate('{{pg}}', { ...facts, pg: '{{deposit}} $& <b>' })).toBe('{{deposit}} $& <b>')
  })
  it('refuses to send a message with a hole in it', () => {
    expect(() => fillTemplate('{{pg}} {{due}}', facts)).toThrow('due')
  })
  it('finds places that do not exist while the message is being written', () => {
    expect(checkTemplate('{{pg}} {{owner_name}} {{refund}}')).toEqual(['owner_name', 'refund'])
    expect(checkTemplate('{{pg}} {{ due }}')).toEqual([])
  })
})

describe('which version may be used', () => {
  const v = (version, approvedOn) => ({ version, approvedOn, text: `v${version}` })
  it('is never one that a lawyer has not approved', () => {
    expect(usable([])).toBeNull()
    expect(usable([v(1), v(2)])).toBeNull()
  })
  it('is the newest approved one, even when a newer draft exists', () => {
    expect(usable([v(1, '2027-01-01'), v(3), v(2, '2027-02-01')])).toMatchObject({ version: 2 })
  })
})
