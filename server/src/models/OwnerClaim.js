import mongoose from './mongoose.js'

// Someone says that they run a PG. Only a code from our call to the PG's public number makes it true.
const schema = new mongoose.Schema({
  user: { type: mongoose.ObjectId, ref: 'User', required: true },
  building: { type: mongoose.ObjectId, ref: 'Building', required: true, index: true },
  name: { type: String, required: true },
  role: { type: String, enum: ['owner', 'manager', 'caretaker'], required: true },
  status: { type: String, enum: ['new', 'called', 'verified', 'refused', 'ended'], default: 'new', index: true },
  sentAt: { type: Date, required: true },
  // Who called, when, which number, and where that number came from.
  call: new mongoose.Schema({ by: { type: mongoose.ObjectId, ref: 'User' }, at: Date, number: String, source: String }, { _id: false }),
  code: new mongoose.Schema({ hash: String, until: Date, tries: { type: Number, default: 0 } }, { _id: false }),
  verifiedAt: Date,
  reason: String,
}, { timestamps: true })
schema.index({ user: 1, building: 1 }, { unique: true })

export const OwnerClaim = mongoose.model('OwnerClaim', schema)
