import mongoose from './mongoose.js'

// What the public sees about one PG or one owner for one month. Made once a month and never changed.
const schema = new mongoose.Schema({
  subject: { type: mongoose.ObjectId, required: true },
  kind: { type: String, enum: ['building', 'operator'], required: true },
  month: { type: String, required: true, index: true },
  record: { type: mongoose.Schema.Types.Mixed, required: true },
  cost: mongoose.Schema.Types.Mixed,
  // Only for the owner: the rating after paying one more student.
  better: Number,
  replies: mongoose.Schema.Types.Mixed,
  rulesVersion: { type: String, required: true },
}, { timestamps: true })
schema.index({ subject: 1, month: 1 }, { unique: true })

export const RatingSnapshot = mongoose.model('RatingSnapshot', schema)
