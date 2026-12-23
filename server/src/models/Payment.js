import { PAID_BY } from '../config/rules.js'
import mongoose from './mongoose.js'

const paise = { type: Number, min: 0, validate: Number.isInteger }

const schema = new mongoose.Schema({
  stay: { type: mongoose.ObjectId, ref: 'Stay', required: true },
  student: { type: mongoose.ObjectId, ref: 'User', required: true, index: true },
  // "2026-12". One entry for each month of a stay.
  month: { type: String, required: true },
  rent: { ...paise, required: true },
  electricity: { ...paise, default: 0 },
  other: { ...paise, default: 0 },
  method: { type: String, enum: PAID_BY, required: true },
  paidOn: String,
  payee: String,
  transactionId: String,
  // A checker saw this payment on its screenshot or receipt. Saving the month again clears it.
  checked: Boolean,
  evidence: { type: mongoose.ObjectId, ref: 'Evidence' },
}, { timestamps: true })

schema.index({ stay: 1, month: 1 }, { unique: true })
schema.index({ transactionId: 1, payee: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: 'string' } } })

export const Payment = mongoose.model('Payment', schema)
