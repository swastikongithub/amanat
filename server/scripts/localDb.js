import { fileURLToPath } from 'node:url'

const local = (path) => fileURLToPath(new URL(`../../.local/${path}`, import.meta.url))
process.env.MONGOMS_DOWNLOAD_DIR = local('mongodb-binaries')
process.env.MONGOMS_PREFER_GLOBAL_PATH = 'false'
const { MongoMemoryReplSet } = await import('mongodb-memory-server-core')

// A replica set of one, because "import all rows or none" needs transactions, as on MongoDB Atlas.
export const startLocalDb = (keepIn) => MongoMemoryReplSet.create({
  // Tests start empty databases all the time. Writing the journal every millisecond halves that wait, and loses nothing.
  replSet: { count: 1, name: 'amanat', storageEngine: 'wiredTiger', args: keepIn ? [] : ['--journalCommitInterval', '1'] },
  instanceOpts: keepIn ? [{ port: 27117, dbPath: local(keepIn) }] : [],
})
