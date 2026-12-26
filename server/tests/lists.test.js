import mongoose from 'mongoose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fillList, listOf } from '../scripts/lists.js'
import { seedRecords } from '../scripts/records.js'
import { seedPgs } from '../scripts/seed.js'
import { Building } from '../src/models/Building.js'
import { Case } from '../src/models/Case.js'
import { Stay } from '../src/models/Stay.js'
import { useDb } from './helpers.js'

useDb()
const LOCAL = 'mongodb://127.0.0.1:27117/x'
const all = () => Promise.all([Building, Stay, Case].map((m) => m.countDocuments()))
beforeEach(() => Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({}))))
afterEach(() => vi.restoreAllMocks())

describe('the list of real PGs and the list of test PGs', () => {
  it('share no database and no folder', () => {
    const [real, test] = [listOf(false), listOf(true)]
    for (const key of ['db', 'name', 'uploads']) expect(real[key]).not.toBe(test[key])
  })

  it('a normal start adds nothing that is made up', async () => {
    await fillList(listOf(false), LOCAL)
    expect(await all()).toEqual([0, 0, 0])
  })

  it('a start with ratings adds test PGs and their records, and only once', async () => {
    await fillList(listOf(true), LOCAL)
    const first = await all()
    expect(first).toEqual([5, 23, 23])
    expect(await Building.countDocuments({ name: /^Test PG \d$/ })).toBe(5)
    await fillList(listOf(true), LOCAL)
    expect(await all()).toEqual(first)
  })

  it('made-up data refuses the real list, whoever asks', async () => {
    vi.spyOn(mongoose.connection, 'name', 'get').mockReturnValue(listOf(false).name)
    await expect(seedPgs(LOCAL)).rejects.toThrow('real PGs')
    await expect(seedRecords()).rejects.toThrow('real PGs')
    expect(await all()).toEqual([0, 0, 0])
  })

  it('test PGs refuse a database that is not on this computer', async () => {
    await expect(seedPgs('mongodb+srv://cluster.example.test/amanat')).rejects.toThrow('on this computer')
    expect(await all()).toEqual([0, 0, 0])
  })
})
