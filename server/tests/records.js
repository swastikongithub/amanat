// Makes finished cases, stays and reviews straight in the database, for tests about what the public sees.
import { addDays } from '../src/domain/dates.js'
import { Case } from '../src/models/Case.js'
import { Payment } from '../src/models/Payment.js'
import { Stay } from '../src/models/Stay.js'
import { StudentReview } from '../src/models/StudentReview.js'
import { User } from '../src/models/User.js'

let n = 0
export async function addRecord({ building, movedOutOn = '2027-05-31', points = 100, returned, days = 20, state = 'counted', countedAt = '2027-06-25', proven = true, months = [], review, movedIn = '2026-08-04', student }) {
  n++
  student ??= await User.create({ googleId: `record:${n}`, name: `Test Hidden ${n}`, email: `hidden${n}@example.test`, consentAt: new Date() })
  const at = new Date(`${countedAt}T06:00:00Z`)
  const stay = await Stay.create({ student: student._id, building, startedAt: new Date(`${movedIn}T06:00:00Z`), movedIn, room: `R${n}`, deposit: 1400000, rent: 700000, finished: true, verification: proven ? { status: 'proven', route: 'B', at } : { status: 'none' } })
  const back = returned ?? (points === 0 ? 0 : points === 35 ? 700000 : 1400000)
  if (movedOutOn) {
    await Case.create({
      stay: stay._id, student: student._id, building, state, movedOutOn, dueOn: addDays(movedOutOn, 30), points, tracked: true, countedAt: at, submittedAt: at,
      refunds: back ? [{ amount: back, on: addDays(movedOutOn, days) }] : [],
    })
  }
  await Payment.insertMany(months.map((m, i) => ({ stay: stay._id, student: student._id, month: `2026-${String(9 + i).padStart(2, '0')}`, rent: 700000, method: 'upi', checked: true, ...m })))
  const made = review && await StudentReview.create({ stay: stay._id, student: student._id, building, scores: [4, 4, 4, 4, 4], text: `Test review number ${n}, long enough.`, when: 'after', status: 'passed', proof: ['agreement', 'payments'], ...review })
  return { student, stay, review: made }
}
