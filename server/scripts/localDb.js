import { fileURLToPath } from 'node:url'

const local = (path) => fileURLToPath(new URL(`../../.local/${path}`, import.meta.url))
process.env.MONGOMS_DOWNLOAD_DIR = local('mongodb-binaries')
process.env.MONGOMS_PREFER_GLOBAL_PATH = 'false'
const { MongoMemoryReplSet } = await import('mongodb-memory-server-core')

// A replica set of one, because "import all rows or none" needs transactions, as on MongoDB Atlas.
export const startLocalDb = (keepIn) => MongoMemoryReplSet.create({
  replSet: { count: 1, name: 'amanat', storageEngine: 'wiredTiger' },
  instanceOpts: keepIn ? [{ port: 27117, dbPath: local(keepIn) }] : [],
})
