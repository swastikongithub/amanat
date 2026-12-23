import mongoose from './mongoose.js'

// What a checker said about their link to a PG. "I have a link" can never be taken back.
const schema = new mongoose.Schema({
  reviewer: { type: mongoose.ObjectId, ref: 'User', required: true },
  building: { type: mongoose.ObjectId, ref: 'Building', required: true },
  free: { type: Boolean, required: true },
  at: { type: Date, required: true },
})
schema.index({ reviewer: 1, building: 1 }, { unique: true })

export const Declaration = mongoose.model('Declaration', schema)
