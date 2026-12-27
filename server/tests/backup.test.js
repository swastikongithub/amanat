import mongoose from 'mongoose'
import { beforeEach, describe, expect, it } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { Backup } from '../src/models/Backup.js'
import { Building } from '../src/models/Building.js'
import { backUp, openBackup, restoreInto } from '../src/services/backup.js'
import { addPg, memoryStore, post, signIn, testApp, testEnv, useDb } from './helpers.js'

useDb()

const DAY = 86_400_000
const env = testEnv({ BACKUP_KEY: 'only-for-tests-only-for-tests-only-for-tests' })
let clock, files
// A copy holds what the database has confirmed. The tests do not wait for that, to be quick. MongoDB Atlas always does.
const confirmed = () => mongoose.connection.db.collection('waits').insertOne({}, { writeConcern: { w: 'majority' } })

const run = async (change) => { await confirmed(); await backUp({ env, files, now: () => clock, ...change }) }
beforeEach(async () => { clock = Date.parse('2027-07-01T06:00:00Z'); files = memoryStore(); await Backup.deleteMany({}); await Building.deleteMany({}) })

const other = async (name) => { const db = mongoose.connection.getClient().db(`${mongoose.connection.name}-${name}`); await db.dropDatabase(); return db }

describe('backups', () => {
  it('brings everything back as it was, except who is signed in', async () => {
    const student = await signIn(testApp(), 'student1')
    const pg = await addPg({ name: 'Test PG Backup' })
    expect((await post(student, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })).status).toBe(201)
    await run()
    const saved = await openBackup({ env, files, day: '2027-07-01' })
    const db = await other('back')
    await restoreInto(db, saved)
    for (const name of ['users', 'buildings', 'stays']) {
      const before = await mongoose.connection.db.collection(name).find().sort({ _id: 1 }).toArray()
      expect(before.length).toBeGreaterThan(0)
      // The same kinds of values too: dates are dates and IDs are IDs.
      expect(await db.collection(name).find().sort({ _id: 1 }).toArray()).toStrictEqual(before)
    }
    expect(await mongoose.connection.db.collection('sessions').countDocuments()).toBeGreaterThan(0)
    expect(saved).not.toHaveProperty('sessions')
    await db.dropDatabase()
  })

  it('can be read by nobody without the key, and notices a change', async () => {
    await addPg({ name: 'Test PG Secret' })
    await run()
    const [key] = files.keys()
    const body = await files.get(key)
    expect(body.toString('latin1')).not.toContain('Test PG')
    await expect(openBackup({ env: { BACKUP_KEY: 'x'.repeat(40) }, files, day: '2027-07-01' })).rejects.toThrow()
    body[body.length - 1] ^= 1
    await files.put(key, body)
    await expect(openBackup({ env, files, day: '2027-07-01' })).rejects.toThrow()
  })

  it('is made once a day, and tried again when it failed', async () => {
    await addPg()
    let puts = 0
    const counting = { ...files, put: async (...a) => { puts++; if (puts === 1) throw new Error('storage is away'); return files.put(...a) } }
    await expect(run({ files: counting })).rejects.toThrow('storage is away')
    expect(await Backup.countDocuments()).toBe(0)
    await run({ files: counting }); await run({ files: counting })
    expect(puts).toBe(2)
    clock += DAY
    await run({ files: counting })
    expect(puts).toBe(3)
    expect((await Backup.find().sort('day')).map((b) => b.day)).toEqual(['2027-07-01', '2027-07-02'])
  })

  it('does not count as made when what was stored cannot be opened', async () => {
    await addPg()
    await expect(run({ files: { ...files, get: async () => Buffer.from('broken') } })).rejects.toThrow()
    expect(await Backup.countDocuments()).toBe(0)
  })

  it('is deleted after its days, the file too', async () => {
    await addPg()
    await run()
    clock += (RULES.keepBackupDays - 1) * DAY
    await run()
    expect(files.keys()).toHaveLength(2)
    clock += DAY
    await run()
    expect(files.keys().some((k) => k.includes('2027-07-01'))).toBe(false)
    expect(await Backup.exists({ day: '2027-07-01' })).toBeNull()
  })

  it('never saves an empty database over a good copy, and does nothing without a key', async () => {
    await run()
    expect(files.keys()).toEqual([])
    await addPg()
    await run({ env: testEnv() })
    expect(files.keys()).toEqual([])
  })

  it('is put back only into an empty database', async () => {
    await addPg({ name: 'Test PG Old' })
    await run()
    const saved = await openBackup({ env, files, day: '2027-07-01' })
    const db = await other('full')
    await db.collection('users').insertOne({ name: 'Test' })
    await expect(restoreInto(db, saved)).rejects.toThrow('not empty')
    expect(await db.collection('buildings').countDocuments()).toBe(0)
    // Somebody who only opened the new site has a session there. That is nothing worth keeping.
    await db.collection('users').deleteMany({}); await db.collection('sessions').insertOne({ session: '{}' })
    await restoreInto(db, saved)
    expect(await db.collection('buildings').countDocuments()).toBe(1)
    await db.dropDatabase()
  })
})
