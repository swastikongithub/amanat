import { Case } from '../models/Case.js'
import { CaseEvent } from '../models/CaseEvent.js'
import { Job } from '../models/Job.js'
import { Payment } from '../models/Payment.js'
import { Answer } from '../models/Question.js'
import { Stay } from '../models/Stay.js'
import { removeEverything } from './files.js'
import { removeReviews } from './publicInfo.js'

// Removes whole records for good, with everything that belongs to them.
// Files go first. If that fails half-way, the record is still there and the student can try again.
export async function removeStays(files, ids) {
  const stay = { $in: ids }
  await removeEverything(files, ids)
  await CaseEvent.deleteMany({ case: { $in: await Case.distinct('_id', { stay }) } })
  await removeReviews({ stay })
  await Promise.all([Case, Job, Payment, Answer].map((m) => m.deleteMany({ stay })))
  await Stay.deleteMany({ _id: stay })
}
