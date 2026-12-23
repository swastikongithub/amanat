import mongoose from './mongoose.js'

// What an owner says in public: one reply under a review, or a few words beside the deposit record.
// A checker reads it first, so that it names no student.
const schema = new mongoose.Schema({
  building: { type: mongoose.ObjectId, ref: 'Building', required: true },
  // Empty for the words beside the deposit record.
  review: { type: mongoose.ObjectId, ref: 'StudentReview', default: null },
  by: { type: mongoose.ObjectId, ref: 'User' },
  text: { type: String, required: true },
  status: { type: String, enum: ['waiting', 'passed', 'refused'], default: 'waiting', index: true },
  reason: String,
  sentAt: { type: Date, required: true },
}, { timestamps: true })
schema.index({ building: 1, review: 1 }, { unique: true })

export const OwnerWords = mongoose.model('OwnerWords', schema)
