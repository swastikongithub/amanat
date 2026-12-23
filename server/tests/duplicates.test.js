import { describe, expect, it } from 'vitest'
import { compareWithList } from '../src/domain/duplicates.js'

const pg = (change) => ({ name: 'Test PG 1', area: 'Law Gate', address: 'Test Street 1', ...change })

describe('PGs that may already be on the list', () => {
  it('is the same only when name, area and address all match', () => {
    expect(compareWithList(pg({ name: ' test  pg 1 ', address: 'TEST STREET, 1' }), [pg()])).toMatchObject({ same: pg() })
  })

  it.each([['another address', 'Test Street 9'], ['no address', undefined]])('warns for the same name and area with %s', (_, address) => {
    expect(compareWithList(pg({ address }), [pg()])).toEqual({ same: undefined, similar: [pg()] })
  })

  it('never calls two blank addresses the same', () => {
    expect(compareWithList(pg({ address: undefined }), [pg({ address: '' })]).same).toBeUndefined()
  })

  it('warns for the same phone number, for a near spelling, and for an earlier name', () => {
    expect(compareWithList(pg({ name: 'Other', phone: '+919000000001' }), [pg({ phone: '+919000000001', area: 'Green Valley' })]).similar).toHaveLength(1)
    expect(compareWithList(pg({ name: 'Test P.G. 1 Boys Hostel' }), [pg()]).similar).toHaveLength(1)
    expect(compareWithList(pg({ name: 'Old Test Name' }), [pg({ earlierNames: ['Old Test Name'] })]).similar).toHaveLength(1)
  })

  it('stays quiet for different PGs', () => {
    expect(compareWithList(pg({ name: 'Test PG 2' }), [pg(), pg({ name: 'Sample Rooms' })]).similar).toEqual([])
    expect(compareWithList(pg(), [pg({ area: 'Green Valley' })]).similar).toEqual([])
  })
})
