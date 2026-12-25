import mongoose from './mongoose.js'

// A result that already counted for a PG, kept after the student deleted their account. It shows nobody whose it was.
const schema = new mongoose.Schema({
  building: { type: mongoose.ObjectId, ref: 'Building', required: true, index: true },
  state: { type: String, enum: ['counted', 'disputed'], required: true },
  points: Number,
  tracked: Boolean,
  told: Boolean,
  replied: Boolean,
  // Which person and PG, unreadable, see services/oneStay.js. With the two days, the same stay cannot count again.
  mark: { type: String, index: true },
  movedIn: String,
  movedOutOn: { type: String, required: true },
  deposit: Number,
  returned: Number,
  fullOn: String,
  countedAt: { type: Date, required: true },
})

export const OldResult = mongoose.model('OldResult', schema)
