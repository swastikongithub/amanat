import mongoose from './mongoose.js'

// A result that already counted for a PG, kept after the student deleted their account. It points to nobody.
const schema = new mongoose.Schema({
  building: { type: mongoose.ObjectId, ref: 'Building', required: true, index: true },
  state: { type: String, enum: ['counted', 'disputed'], required: true },
  points: Number,
  tracked: Boolean,
  told: Boolean,
  replied: Boolean,
  movedOutOn: { type: String, required: true },
  deposit: Number,
  returned: Number,
  fullOn: String,
  countedAt: { type: Date, required: true },
})

export const OldResult = mongoose.model('OldResult', schema)
