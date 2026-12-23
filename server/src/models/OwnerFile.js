import mongoose from './mongoose.js'

// A receipt or bill that an owner added to their reply. Only checkers open it.
const schema = new mongoose.Schema({
  case: { type: mongoose.ObjectId, ref: 'Case', required: true, index: true },
  owner: { type: mongoose.ObjectId, ref: 'User', required: true, index: true },
  mime: { type: String, required: true },
  size: { type: Number, required: true },
  sha256: { type: String, required: true },
  key: { type: String, required: true },
  copyKey: String,
  uploadedAt: { type: Date, required: true },
})

export const OwnerFile = mongoose.model('OwnerFile', schema)
