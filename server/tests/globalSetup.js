import { startLocalDb } from '../scripts/localDb.js'

export default async function setup(project) {
  const db = await startLocalDb()
  project.provide('mongoUri', db.getUri())
  return () => db.stop()
}
