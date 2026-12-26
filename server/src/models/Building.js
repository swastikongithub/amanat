import mongoose from './mongoose.js'
import { AREAS, PG_STATUSES, PG_TYPES } from '../config/rules.js'
import { matchKey } from '../domain/duplicates.js'

export const FACTS = ['meals', 'gateCloses', 'rooms', 'wifi', 'powerBackup', 'visitors']

const paise = { type: Number, min: 1, validate: Number.isInteger }
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  earlierNames: [String],
  operator: { type: mongoose.ObjectId, ref: 'Operator', index: true },
  area: { type: String, enum: AREAS, required: true },
  address: String,
  // Blank while nobody knows who it is for.
  type: { type: String, enum: PG_TYPES },
  rent: paise,
  rentDate: String,
  deposit: paise,
  walkMinutes: Number,
  ...Object.fromEntries(FACTS.map((f) => [f, String])),
  phone: String,
  googlePlaceId: String,
  status: { type: String, enum: PG_STATUSES, required: true },
  // Where each detail came from, and when it was checked: { rent: { from, checkedOn } }
  sources: { type: Map, of: new mongoose.Schema({ from: String, checkedOn: String }, { _id: false }), default: {} },
  // Accounts that we know belong to this PG, and why.
  payees: [new mongoose.Schema({ name: { type: String, required: true }, by: { type: String, enum: ['document', 'owner', 'reviewer'], required: true }, reason: String, at: Date }, { _id: false })],
  matchKey: String,
}, { timestamps: true })

schema.pre('validate', function () { this.matchKey = matchKey(this) })
schema.index({ matchKey: 1 }, { unique: true, partialFilterExpression: { matchKey: { $type: 'string' } } })
schema.index({ name: 1, area: 1 })

schema.methods.setDetails = function (details, source) {
  for (const [key, value] of Object.entries(details)) {
    if (this.get(key) === value) continue
    if (key === 'name' && this.name && !this.earlierNames.includes(this.name)) this.earlierNames.push(this.name)
    this.set(key, value)
    if (value === undefined) this.sources.delete(key)
    else if (key !== 'status') this.sources.set(key, source)
  }
  return this
}

export const Building = mongoose.model('Building', schema)
