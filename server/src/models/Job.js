import mongoose from './mongoose.js'

// One email that must be sent once. The unique key stops a second one.
const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  stay: { type: mongoose.ObjectId, ref: 'Stay', required: true, index: true },
  user: { type: mongoose.ObjectId, ref: 'User', required: true, index: true },
  date: { type: String, required: true },
  status: { type: String, enum: ['waiting', 'sending', 'sent', 'failed'], default: 'waiting', index: true },
  attempts: { type: Number, default: 0 },
  lastError: String,
}, { timestamps: true })

export const Job = mongoose.model('Job', schema)
