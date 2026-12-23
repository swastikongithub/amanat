import mongoose from './mongoose.js'

// The history of a case. Written once: nothing in the code changes a line.
const schema = new mongoose.Schema({
  case: { type: mongoose.ObjectId, ref: 'Case', required: true, index: true },
  action: { type: String, required: true },
  from: String,
  to: String,
  // Empty when only time passed.
  who: { type: mongoose.ObjectId, ref: 'User' },
  at: { type: Date, required: true },
  reason: String,
})

export const CaseEvent = mongoose.model('CaseEvent', schema)
