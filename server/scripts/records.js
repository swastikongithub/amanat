// Makes a finished stay straight in the database, with its case, payments and review.
// Only for tests, and for looking at ratings on your own computer. Every name says "Test".
import { addDays } from '../src/domain/dates.js'
import { Building } from '../src/models/Building.js'
import { Case } from '../src/models/Case.js'
import { Payment } from '../src/models/Payment.js'
import { Answer, Question } from '../src/models/Question.js'
import { RatingSnapshot } from '../src/models/RatingSnapshot.js'
import { Stay } from '../src/models/Stay.js'
import { StudentReview } from '../src/models/StudentReview.js'
import { User } from '../src/models/User.js'
import { publishMonth } from '../src/services/publish.js'
import { onlyTestList } from './seed.js'

let n = 0
export async function addRecord({ building, movedOutOn = '2027-05-31', points = 100, returned, days = 20, state = 'counted', countedAt = '2027-06-25', proven = true, months = [], review, movedIn = '2026-08-04', student }) {
  const me = ++n
  student ??= await User.create({ googleId: `record:${me}`, name: `Test Hidden ${me}`, email: `hidden${me}@example.test`, consentAt: new Date() })
  const at = new Date(`${countedAt}T06:00:00Z`)
  const stay = await Stay.create({ student: student._id, building, startedAt: new Date(`${movedIn}T06:00:00Z`), movedIn, room: `R${me}`, deposit: 1400000, rent: 700000, finished: true, verification: proven ? { status: 'proven', route: 'B', at } : { status: 'none' } })
  const back = returned ?? (points === 0 ? 0 : points === 35 ? 700000 : 1400000)
  if (movedOutOn) {
    await Case.create({
      stay: stay._id, student: student._id, building, state, movedOutOn, dueOn: addDays(movedOutOn, 30), points, tracked: true, countedAt: at, submittedAt: at,
      refunds: back ? [{ amount: back, on: addDays(movedOutOn, days) }] : [],
    })
  }
  await Payment.insertMany(months.map((m, i) => ({ stay: stay._id, student: student._id, month: `2026-${String(9 + i).padStart(2, '0')}`, rent: 700000, method: 'upi', checked: true, ...m })))
  const made = review && await StudentReview.create({ stay: stay._id, student: student._id, building, scores: [4, 4, 4, 4, 4], text: `Test review number ${me}, long enough.`, when: 'after', status: 'passed', proof: ['agreement', 'payments'], ...review })
  return { student, stay, review: made }
}

const times = (count, change) => Array.from({ length: count }, () => change)
const PGS = {
  // The first worked example of the brief: 7 on time, 2 late, 1 in part, 2 nothing. It rates 3.6.
  'Test PG 1': [...times(7, { points: 100, days: 20 }), ...times(2, { points: 70, days: 41 }), { points: 35, days: 25 }, ...times(2, { points: 0 })],
  'Test PG 2': [...times(4, { points: 100, days: 12 }), { points: 70, days: 48 }],
  'Test PG 3': [...times(3, { points: 100, days: 27 }), { points: 0 }],
  'Test PG 4': times(2, { points: 100 }),
}
const REVIEWS = { 'Test PG 1': [[3, 4, 4, 4, 5], [2, 3, 4, 3, 3], [4, 5, 3, 5, 5], [3, 4, 3, 3, 5]], 'Test PG 2': [[5, 4, 4, 5, 5], [4, 4, 4, 5, 5], [4, 4, 3, 4, 5]], 'Test PG 3': [[3, 3, 3, 3, 3]] }

// Clearly fake records for the fake PGs. seedPgs has already refused any online database.
export async function seedRecords(now = Date.now()) {
  onlyTestList()
  if (await Stay.exists({ room: 'R1' })) return
  const day = (days) => new Date(now - days * 86_400_000).toISOString().slice(0, 10)
  for (const [name, cases] of Object.entries(PGS)) {
    const { _id: building } = await Building.findOne({ name })
    for (const [i, c] of cases.entries()) {
      const scores = REVIEWS[name]?.[i]
      const { stay } = await addRecord({
        building, ...c, movedIn: day(500 + i * 9), movedOutOn: day(190 + i * 9), countedAt: day(60), days: c.days,
        months: i < 5 && name !== 'Test PG 4' ? [{ electricity: 62000, other: 23000 }, { electricity: 58000, other: 27000 }] : [],
        review: scores && { scores, text: `Test review ${i + 1} for ${name}. These words are made up for testing.` },
      })
      if (name === 'Test PG 1' && i === 0) {
        const question = await Question.create({ building, text: 'Test question: is there a study room?' })
        await Answer.create({ question: question._id, stay: stay._id, text: 'Test answer: yes, on the first floor.', status: 'passed' })
      }
    }
  }
  // An empty page for this month may already be published.
  await RatingSnapshot.deleteMany({})
  await publishMonth({ now: () => now })
}
