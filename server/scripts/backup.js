// npm run backup:check                   opens the newest copy of the live database, puts it into an empty one on this computer, and throws that away
// npm run backup:restore -- 2026-12-28   puts the copy of that day into the database of .env.live, and only if that one is empty
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import mongoose from 'mongoose'
import { loadEnv } from '../src/config/env.js'
import { RULES } from '../src/config/rules.js'
import { addDays, daysBetween, isDate, todayInIndia } from '../src/domain/dates.js'
import { countOf, openBackup, restoreInto } from '../src/services/backup.js'
import { createFiles } from '../src/services/store.js'

const [what, asked] = process.argv.slice(2)
const env = loadEnv(Object.fromEntries(Object.entries(parseEnv(readFileSync(fileURLToPath(new URL('../../.env.live', import.meta.url)), 'utf8')))))
const files = createFiles(env)
const today = todayInIndia(Date.now())
const stop = (why) => { console.error(why); process.exit(1) }

// The list of copies is in the database that may be lost, so ask the storage for each day.
async function newest() {
  for (let n = 0; n < RULES.keepBackupDays; n++) {
    const day = addDays(today, -n)
    try { return { day, saved: await openBackup({ env, files, day }) } } catch (err) { if (err.name !== 'NoSuchKey') throw err }
  }
  return stop(`There is no backup from the last ${RULES.keepBackupDays} days.`)
}

async function putInto(uri, saved) {
  await mongoose.connect(uri)
  try {
    const { db } = mongoose.connection
    await restoreInto(db, saved)
    for (const [name, list] of Object.entries(saved)) if (await db.collection(name).countDocuments() !== list.length) throw new Error(`Not everything came back: ${name}`)
  } finally { await mongoose.disconnect() }
}

if (what === 'check') {
  const { day, saved } = await newest()
  const { startLocalDb } = await import('./localDb.js')
  const local = await startLocalDb()
  try { await putInto(local.getUri('check'), saved) } finally { await local.stop() }
  console.log(`The backup of ${day} can be restored: ${countOf(saved)} records.\n${Object.entries(saved).filter(([, list]) => list.length).map(([name, list]) => `  ${name}: ${list.length}`).join('\n')}`)
  if (daysBetween(day, today) > 1) stop('But it is older than yesterday. Look for "backUp failed" in the log of the site.')
} else if (what === 'restore' && isDate(asked)) {
  const saved = await openBackup({ env, files, day: asked })
  await putInto(env.MONGODB_URI, saved)
  console.log(`${countOf(saved)} records of ${asked} are back. Accounts and records that were deleted after that day are back too: delete them again.`)
} else stop('Say what to do: npm run backup:check, or npm run backup:restore -- 2026-12-28')
