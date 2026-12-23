import { PAID_BY, PROMISES } from '../config/rules.js'
import mongoose from './mongoose.js'

const paise = { type: Number, min: 1, validate: Number.isInteger }

const schema = new mongoose.Schema({
  student: { type: mongoose.ObjectId, ref: 'User', required: true, index: true, immutable: true },
  building: { type: mongoose.ObjectId, ref: 'Building', required: true },
  startedAt: { type: Date, required: true, immutable: true },
  movedIn: { type: String, required: true },
  room: String,
  deposit: paise,
  rent: paise,
  depositHow: { type: String, enum: PAID_BY },
  // Days agreed for giving the deposit back. Empty when nothing was agreed.
  refundDays: Number,
  noticeDays: Number,
  promised: { type: [{ type: String, enum: PROMISES }], default: [] },
  noAgreement: { type: Boolean, default: false },
  // Where "Finish later" opens the record again.
  step: { type: Number, min: 1, max: 5, default: 2 },
  finished: { type: Boolean, default: false },
}, { timestamps: true })

export const Stay = mongoose.model('Stay', schema)
