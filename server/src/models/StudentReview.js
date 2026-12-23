import mongoose from './mongoose.js'

const star = { type: Number, min: 1, max: 5, validate: Number.isInteger }

const schema = new mongoose.Schema({
  stay: { type: mongoose.ObjectId, ref: 'Stay', required: true, unique: true, immutable: true },
  student: { type: mongoose.ObjectId, ref: 'User', required: true, index: true, immutable: true },
  building: { type: mongoose.ObjectId, ref: 'Building', required: true, index: true },
  // Food, cleanliness, Wi-Fi and power, owner and staff, safety.
  scores: { type: [star], required: true, validate: (v) => v.length === 5 },
  text: { type: String, required: true },
  when: { type: String, enum: ['after', 'now'], required: true },
  status: { type: String, enum: ['waiting', 'passed', 'refused', 'removed'], default: 'waiting', index: true },
  sentAt: Date,
  // Which kinds of proof were checked. Only the kinds are public.
  proof: [String],
  reason: String,
  removal: new mongoose.Schema({ reason: String, by: { type: mongoose.ObjectId, ref: 'User' }, at: Date }, { _id: false }),
  reports: [new mongoose.Schema({ reason: String, at: Date }, { _id: false })],
  deletedAt: Date,
}, { timestamps: true })

export const StudentReview = mongoose.model('StudentReview', schema)

const vote = new mongoose.Schema({
  review: { type: mongoose.ObjectId, ref: 'StudentReview', required: true },
  user: { type: mongoose.ObjectId, ref: 'User', required: true, index: true },
})
vote.index({ review: 1, user: 1 }, { unique: true })

export const ReviewVote = mongoose.model('ReviewVote', vote)
