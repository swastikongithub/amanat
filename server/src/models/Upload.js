import { PROOF_TYPES, ROOM_AREAS } from '../config/rules.js'
import mongoose from './mongoose.js'

// A file that is still arriving, part by part.
const schema = new mongoose.Schema({
  stay: { type: mongoose.ObjectId, ref: 'Stay', required: true, index: true },
  type: { type: String, enum: PROOF_TYPES, required: true },
  area: { type: String, enum: ROOM_AREAS },
  lastDay: Boolean,
  size: { type: Number, required: true },
  received: { type: Number, default: 0 },
  parts: [String],
  startedAt: { type: Date, required: true, index: true },
})

export const Upload = mongoose.model('Upload', schema)
