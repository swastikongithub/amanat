import { RULES } from '../config/rules.js'
import { compareReading, factsOf, showsAadhaar } from '../domain/reading.js'
import { HttpError } from '../middleware/errors.js'
import { Payment } from '../models/Payment.js'
import { User } from '../models/User.js'

// A second look at photos and PDF files for the checker. The text of a paper is never saved and never logged:
// it stays in memory for an hour, so that opening a file again is quick.
export function createReading({ files, reader }) {
  const kept = new Map()
  // A PDF has no copy, so the reader gets the file itself.
  const textOf = (file) => {
    const id = String(file._id)
    if (!kept.has(id)) {
      const text = files.get(file.copyKey ?? file.key).then(reader.read)
      kept.set(id, text)
      text.then(() => setTimeout(() => kept.delete(id), RULES.readingKeptMs).unref(), () => kept.delete(id))
    }
    return kept.get(id)
  }

  // What each file of this stay should show. Nothing when it is switched off.
  async function factsFor(stay, pg) {
    if (!reader) return () => undefined
    const [payments, student] = await Promise.all([Payment.find({ stay: stay._id }).lean(), User.findById(stay.student?._id ?? stay.student, 'name').lean()])
    const typed = payments.map((p) => ({ file: p.evidence, method: p.method, total: p.rent + p.electricity + p.other, paidOn: p.paidOn, payee: p.payee, transactionId: p.transactionId }))
    return (file) => {
      const facts = factsOf({ id: file._id, type: file.type }, { pg, student: student?.name, movedIn: stay.movedIn, deposit: stay.deposit }, typed)
      return facts.length ? facts : undefined
    }
  }

  async function read(file, facts) {
    const text = await textOf(file).catch(() => { throw new HttpError(503, 'not_read') })
    return { facts: compareReading(text, facts), aadhaar: showsAadhaar(text, facts.filter((f) => f.kind === 'transactionId').map((f) => f.value)) }
  }
  return { factsFor, read }
}
