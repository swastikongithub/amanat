import mongoose from 'mongoose'
import { Building } from '../src/models/Building.js'
import { findOrAddOperator } from '../src/models/Operator.js'

const PGS = [
  { name: 'Test PG 1', operator: 'Test Operator A', area: 'Law Gate', address: 'Test Street 1', type: 'boys', rent: 700000, deposit: 1400000, walkMinutes: 7, meals: 'Breakfast and dinner', gateCloses: '10 pm', rooms: '2 or 3 sharing', wifi: 'Included', powerBackup: 'Inverter', visitors: 'Not allowed in rooms', status: 'confirmed' },
  { name: 'Test PG 2', operator: 'Test Operator A', area: 'Green Valley', address: 'Test Street 2', type: 'girls', rent: 850000, deposit: 850000, walkMinutes: 12, meals: 'Breakfast and dinner', gateCloses: '9:30 pm', rooms: '2 sharing', status: 'confirmed' },
  { name: 'Test PG 3', operator: 'Test Operator B', area: 'Law Gate', address: 'Test Street 3', type: 'co-living', rent: 950000, walkMinutes: 5, wifi: 'Included', status: 'confirmed' },
  { name: 'Test PG 4', area: 'Green Valley', type: 'girls', rent: 650000, deposit: 1300000, status: 'needs_checking' },
  { name: 'Test PG 5', area: 'Law Gate', type: 'boys', walkMinutes: 9, status: 'possibly_closed' },
]

export const REAL_LIST = 'amanat-real' // the name of the database with real PGs

// Nothing made up may stand beside a real name. Everything that writes test data asks this first.
export function onlyTestList() {
  if (mongoose.connection.name === REAL_LIST) throw new Error('Test data may not go into the list of real PGs.')
}

// Clearly fake PGs for looking around. Never for an online database.
export async function seedPgs(uri) {
  onlyTestList()
  const hosts = uri.replace(/^mongodb:\/\//, '').split('/')[0].split(',')
  if (!uri.startsWith('mongodb://') || !hosts.every((h) => /^(127\.0\.0\.1|localhost):\d+$/.test(h))) {
    throw new Error('Test data may only go into the database on this computer.')
  }
  for (const { operator, ...details } of PGS) {
    if (await Building.exists({ name: details.name })) continue
    const owner = await findOrAddOperator(operator)
    const from = { from: 'Made up for testing', checkedOn: '2026-12-20' }
    await new Building().setDetails({ ...details, ...(details.rent && { rentDate: '2026-12-01' }), ...(owner && { operator: owner._id }) }, from).save()
  }
}
