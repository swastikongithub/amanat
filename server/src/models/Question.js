import mongoose from './mongoose.js'

const question = new mongoose.Schema({
  building: { type: mongoose.ObjectId, ref: 'Building', required: true, index: true },
  user: { type: mongoose.ObjectId, ref: 'User', index: true },
  text: { type: String, required: true },
}, { timestamps: true })

export const Question = mongoose.model('Question', question)

const answer = new mongoose.Schema({
  question: { type: mongoose.ObjectId, ref: 'Question', required: true },
  stay: { type: mongoose.ObjectId, ref: 'Stay', required: true, index: true },
  text: { type: String, required: true },
  // A person reads it before it is public, because it can name someone.
  status: { type: String, enum: ['waiting', 'passed', 'refused'], default: 'waiting', index: true },
  reason: String,
}, { timestamps: true })
answer.index({ question: 1, stay: 1 }, { unique: true })

export const Answer = mongoose.model('Answer', answer)
