import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { promisify } from 'node:util'
import { gunzip, gzip } from 'node:zlib'
import mongoose from 'mongoose'
import { RULES } from '../config/rules.js'
import { addDays, todayInIndia } from '../domain/dates.js'
import { Backup } from '../models/Backup.js'
import { Building } from '../models/Building.js'

const { EJSON } = mongoose.mongo.BSON
const [pack, unpack] = [promisify(gzip), promisify(gunzip)]
const fileOf = (day) => `backups/${day}`
// Who is signed in belongs in no copy: whoever has a session is that person.
const LEFT_OUT = ['sessions']

const keyOf = (env) => createHash('sha256').update(env.BACKUP_KEY).digest()

// The day is part of the seal, so an old copy cannot stand in for a new one.
function seal(env, day, body) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', keyOf(env), iv).setAAD(Buffer.from(day))
  const sealed = Buffer.concat([cipher.update(body), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), sealed])
}

export async function openBackup({ env, files, day }) {
  const body = await files.get(fileOf(day))
  const cipher = createDecipheriv('aes-256-gcm', keyOf(env), body.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(day)).setAuthTag(body.subarray(12, 28))
  return EJSON.parse((await unpack(Buffer.concat([cipher.update(body.subarray(28)), cipher.final()]))).toString(), { relaxed: false })
}

export const countOf = (saved) => Object.values(saved).reduce((sum, list) => sum + list.length, 0)

// Every collection as it was at one and the same moment.
// shortcut: all of it is in memory for a moment, write it in pieces when the database is larger than about 100 MB.
async function readAll({ db }) {
  const names = (await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray()).map((c) => c.name).filter((name) => !LEFT_OUT.includes(name) && !name.startsWith('system.'))
  const session = db.client.startSession({ snapshot: true })
  try {
    const saved = {}
    for (const name of names.sort()) saved[name] = await db.collection(name).find({}, { session }).toArray()
    return saved
  } finally { await session.endSession() }
}

// Once a day. It is written down only after the stored copy was opened again, so a day that failed is tried again an hour later.
export async function backUp({ env, files, now }) {
  if (!env.BACKUP_KEY) return
  const day = todayInIndia(now())
  if (!(await Backup.exists({ day }))) {
    // A database that was wiped, or is new and waits for a copy, must not take the place of a good one.
    if (!(await Building.exists({}))) return
    const saved = await readAll(mongoose.connection)
    const body = seal(env, day, await pack(EJSON.stringify(saved, { relaxed: false })))
    await files.put(fileOf(day), body)
    const records = countOf(await openBackup({ env, files, day }))
    if (records !== countOf(saved)) throw new Error('The stored backup is not complete.')
    await Backup.updateOne({ day }, { $set: { size: body.length, records } }, { upsert: true })
  }
  for (const old of await Backup.find({ day: { $lte: addDays(day, -RULES.keepBackupDays) } })) {
    await files.remove(fileOf(old.day))
    await old.deleteOne()
  }
}

// Only into an empty database, so nothing can ever be overwritten. The indexes come by themselves when the site starts.
export async function restoreInto(db, saved) {
  for (const { name } of await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray()) {
    if (!LEFT_OUT.includes(name) && await db.collection(name).findOne()) throw new Error(`This database is not empty: "${name}" has records. Nothing was changed.`)
  }
  for (const [name, list] of Object.entries(saved)) if (list.length) await db.collection(name).insertMany(list)
}
