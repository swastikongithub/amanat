import mongoose from './mongoose.js'

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  earlierNames: [String],
}, { timestamps: true })
// Strength 2 ignores capitals, so "Test Homes" and "TEST HOMES" are one operator.
schema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })

export const Operator = mongoose.model('Operator', schema)

export const findOrAddOperator = async (name, options) => name
  ? Operator.findOneAndUpdate({ name }, { $setOnInsert: { name } }, { upsert: true, returnDocument: 'after', collation: { locale: 'en', strength: 2 }, ...options })
  : null
