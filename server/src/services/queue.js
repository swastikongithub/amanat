import { resultOf } from '../domain/caseState.js'
import { averageOf } from '../domain/studentReviews.js'
import { Case } from '../models/Case.js'
import { Stay } from '../models/Stay.js'
import { StudentReview } from '../models/StudentReview.js'
import { Suggestion } from '../models/Suggestion.js'
import { flagsFor, needed } from './checking.js'

// shortcut: looks up the flags of each entry one by one and shows 100 of each kind, read them in one go when the queue gets longer.
const MOST = 100

// Everything that waits for a person, oldest first. It names PGs, never students.
export async function queue({ role, without, today, reviews: withReviews }) {
  const open = { building: { $nin: without } }
  const [stays, cases, reviews, suggestions] = await Promise.all([
    Stay.find({ ...open, 'verification.status': 'asked' }).sort('verification.askedAt').limit(MOST).populate('building', 'name'),
    Case.find({ ...open, state: { $in: ['submitted', 'in_review'] } }).sort('submittedAt').limit(MOST).populate([{ path: 'building', select: 'name' }, { path: 'stay' }]),
    withReviews ? StudentReview.find({ ...open, deletedAt: null, $or: [{ status: 'waiting' }, { status: 'passed', 'reports.0': { $exists: true } }] }).sort('sentAt').limit(MOST).populate([{ path: 'building', select: 'name' }, { path: 'stay', select: 'verification' }]) : [],
    role === 'admin' ? Suggestion.find({ status: 'new' }).sort('createdAt').limit(MOST).lean() : [],
  ])
  const items = await Promise.all([
    ...stays.map(async (s) => ({ kind: 'stay', id: s.id, what: 'stay', pg: s.building.name, since: s.verification.askedAt, flags: (await flagsFor(s, null, today)).map((f) => f.kind) })),
    ...cases.map(async (c) => {
      const { state, onTime } = resultOf({ deposit: c.stay.deposit, cuts: c.cuts, refunds: c.refunds, dueOn: c.dueOn, today })
      const proven = c.stay.verification.status === 'proven'
      const flags = [
        c.state === 'submitted' && (proven ? 'tell_owner' : 'stay_first'), c.state === 'in_review' && needed(c, today) > 1 && 'two_checkers',
        ...(await flagsFor(c.stay, c, today)).map((f) => f.kind),
      ].filter(Boolean)
      return { kind: 'case', id: c.id, what: state === 'refunded_full' && !onTime ? 'refunded_late' : state, pg: c.building.name, since: c.submittedAt, flags }
    }),
    ...reviews.map((r) => (r.status === 'waiting'
      ? { kind: 'review', id: r.id, what: 'review', score: averageOf(r.scores), pg: r.building.name, since: r.sentAt, flags: r.stay.verification.status === 'proven' ? [] : ['stay_first'] }
      : { kind: 'report', id: r.id, what: 'report', pg: r.building.name, since: r.reports[0].at, flags: [] })),
    ...suggestions.map((s) => ({ kind: 'pg', id: String(s._id), what: 'pg', pg: s.name, since: s.createdAt, flags: [] })),
  ])
  return items.sort((a, b) => a.since - b.since)
}
