import { PROOF_TYPES, ROOM_AREAS } from '../config/rules.js'
import mongoose from './mongoose.js'

const schema = new mongoose.Schema({
  stay: { type: mongoose.ObjectId, ref: 'Stay', required: true, index: true },
  student: { type: mongoose.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: PROOF_TYPES, required: true },
  area: { type: String, enum: ROOM_AREAS },
  // A room photo from the day of moving out, or later.
  lastDay: Boolean,
  checked: Boolean,
  mime: { type: String, required: true },
  size: { type: Number, required: true },
  sha256: { type: String, required: true, index: true },
  // The file exactly as it arrived, and for pictures a copy without location data. People only ever see the copy.
  key: { type: String, required: true },
  copyKey: String,
  uploadedAt: { type: Date, required: true },
  deletedAt: { type: Date, index: true },
})

export const Evidence = mongoose.model('Evidence', schema)
