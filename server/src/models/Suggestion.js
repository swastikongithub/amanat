import mongoose from './mongoose.js'
import { AREAS, PG_TYPES } from '../config/rules.js'

export const HOW_KNOWN = ['lives_there', 'lived_there', 'visited', 'advert']

const schema = new mongoose.Schema({
  // Empty once that person has deleted their account.
  user: { type: mongoose.ObjectId, ref: 'User' },
  name: { type: String, required: true },
  area: { type: String, enum: [...AREAS, 'other'], required: true },
  // Blank when the student is not sure.
  type: { type: String, enum: PG_TYPES },
  landmark: String,
  howKnown: { type: String, enum: HOW_KNOWN, required: true },
  status: { type: String, enum: ['new', 'added', 'declined'], default: 'new', index: true },
  building: { type: mongoose.ObjectId, ref: 'Building' },
}, { timestamps: true })

export const Suggestion = mongoose.model('Suggestion', schema)
