import { LANGUAGES, MESSAGE_TYPES } from './Case.js'
import mongoose from './mongoose.js'

// One version of one message in one language. New words are always a new version, which needs a new approval.
const schema = new mongoose.Schema({
  type: { type: String, enum: MESSAGE_TYPES, required: true },
  language: { type: String, enum: LANGUAGES, required: true },
  version: { type: Number, required: true },
  text: { type: String, required: true },
  approvedBy: String,
  approvedOn: String,
}, { timestamps: true })
schema.index({ type: 1, language: 1, version: 1 }, { unique: true })

export const Template = mongoose.model('Template', schema)
