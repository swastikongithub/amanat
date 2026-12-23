import mongoose from 'mongoose'

// An unknown field is a mistake or an attack, so refuse it loudly.
mongoose.set('strict', 'throw')
mongoose.set('strictQuery', 'throw')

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
  status: { type: String, enum: ['active', 'blocked'], default: 'active' },
}, { timestamps: true })

export const User = mongoose.model('User', schema)
