import { BACKGROUNDS } from '../config/rules.js'
import mongoose from './mongoose.js'

const schema = new mongoose.Schema({
  googleId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true },
  // For showing who did what. Staff access is decided by the lists in .env, never by this field.
  role: { type: String, enum: ['student', 'reviewer', 'admin'], default: 'student' },
  language: { type: String, enum: ['en', 'hi', 'pa'], default: 'en' },
  adultConfirmedAt: Date,
  consentVersion: String,
  consentAt: Date,
  background: { name: { type: String, enum: BACKGROUNDS, default: 'By date' }, colours: { type: [String], default: undefined } },
  reminders: { rent: { type: Boolean, default: true }, notice: { type: Boolean, default: true }, refund: { type: Boolean, default: true } },
  // Their files are not deleted when a case has been closed for a long time.
  keepProof: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'blocked'], default: 'active' },
}, { timestamps: true })

export const User = mongoose.model('User', schema)
