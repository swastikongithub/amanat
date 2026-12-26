// Two lists that never meet: the real PGs, and test PGs with made-up records. Each has a database and a folder for files of its own, inside .local/.
import { seedRecords } from './records.js'
import { REAL_LIST, seedPgs } from './seed.js'

export const listOf = (test) => (test ? { test, db: 'db', name: 'amanat', uploads: 'uploads' } : { test, db: 'db-real', name: REAL_LIST, uploads: 'uploads-real' })

// Real PGs come only from the file that an admin imports.
export async function fillList({ test }, uri) {
  if (!test) return
  await seedPgs(uri)
  await seedRecords()
}
