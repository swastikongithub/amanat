import { HttpError } from '../middleware/errors.js'
import { Evidence } from '../models/Evidence.js'
import { Payment } from '../models/Payment.js'

const used = () => new HttpError(409, 'transaction_used')

// Saves one month, new or changed. A transaction ID may stand for one month of one stay only.
export async function saveRent(stay, month, { file, ...body }) {
  if (file && !await Evidence.exists({ _id: file, stay: stay._id, deletedAt: null })) {
    throw new HttpError(400, 'invalid', { fields: [{ field: 'file', problem: 'unknown' }] })
  }
  const { transactionId, payee } = body
  if (transactionId) {
    const same = await Payment.find({ transactionId, $nor: [{ stay: stay._id, month }] }, 'payee').lean()
    // Two banks may use the same number, so a different known account is a different payment.
    if (same.some((p) => !p.payee || !payee || p.payee === payee)) throw used()
  }
  try {
    await Payment.findOneAndReplace({ stay: stay._id, month }, { ...body, stay: stay._id, student: stay.student, month, evidence: file }, { upsert: true, runValidators: true })
  } catch (err) {
    throw err.code === 11000 ? used() : err
  }
}
