import { daysBetween } from '../domain/dates.js'
import { averageOf, reviewScore, showsReview } from '../domain/studentReviews.js'
import { Case } from '../models/Case.js'
import { OwnerWords } from '../models/OwnerWords.js'
import { Answer, Question } from '../models/Question.js'
import { RatingSnapshot } from '../models/RatingSnapshot.js'
import { Stay } from '../models/Stay.js'
import { ReviewVote, StudentReview } from '../models/StudentReview.js'

const NONE = { tier: 'none', disputed: 0 }

// The newest published record of each PG or owner. Between two months nothing changes. A list does not need the single cases.
export async function publishedFor(ids, { short } = {}) {
  const newest = await RatingSnapshot.findOne({}, 'month').sort('-month').lean()
  const found = newest ? await RatingSnapshot.find({ subject: { $in: ids }, month: newest.month }, short && '-record.lines').lean() : []
  // Months that were published before may still hold a wait below 0 days.
  for (const { record } of found) if (record?.wait < 0) record.wait = 0
  const map = new Map(found.map((s) => [String(s.subject), s]))
  return (id) => { const { record = NONE, cost, better, replies } = map.get(String(id)) ?? {}; return { record, cost, better, replies } }
}

// Reviews that everyone may read, with the dates they need for "Stayed 10 months, left in 2027".
export async function publicReviews(buildings) {
  const reviews = await StudentReview.find({ building: { $in: buildings }, status: 'passed', deletedAt: null }).sort('-sentAt').lean()
  const ids = reviews.map((r) => r.stay)
  const [stays, cases] = await Promise.all([Stay.find({ _id: { $in: ids } }, 'movedIn').lean(), Case.find({ stay: { $in: ids } }, 'stay movedOutOn').lean()])
  const movedIn = new Map(stays.map((s) => [String(s._id), s.movedIn]))
  const movedOut = new Map(cases.map((c) => [String(c.stay), c.movedOutOn]))
  return reviews.map((r) => ({ ...r, movedIn: movedIn.get(String(r.stay)), movedOutOn: movedOut.get(String(r.stay)) })).filter((r) => showsReview(r, r))
}

// A review that goes for good takes its votes and the owner's reply with it.
export async function removeReviews(filter) {
  const review = { $in: await StudentReview.distinct('_id', filter) }
  await Promise.all([ReviewVote.deleteMany({ review }), OwnerWords.deleteMany({ review })])
  await StudentReview.deleteMany({ _id: review })
}

// The review score of every PG. Reads only what a score needs.
export async function allScores() {
  const reviews = await StudentReview.find({ status: 'passed', deletedAt: null }, 'building stay scores status when').lean()
  const left = new Map((await Case.find({ stay: { $in: reviews.filter((r) => r.when === 'after').map((r) => r.stay) }, movedOutOn: { $exists: true } }, 'stay movedOutOn').lean()).map((c) => [String(c.stay), c]))
  const byPg = Map.groupBy(reviews.filter((r) => showsReview(r, left.get(String(r.stay)) ?? {})), (r) => String(r.building))
  return new Map([...byPg].map(([id, list]) => { const { count, score } = reviewScore(list); return [id, { count, score }] }))
}

export async function reviewsOfPg(building, user) {
  const reviews = await publicReviews([building])
  const ids = reviews.map((r) => r._id)
  const [votes, replies] = await Promise.all([ReviewVote.find({ review: { $in: ids } }).lean(), OwnerWords.find({ review: { $in: ids }, status: 'passed' }).lean()])
  const { parts, ...score } = reviewScore(reviews)
  return {
    ...score, parts,
    list: reviews.map((r) => {
      const mine = votes.filter((v) => v.review.equals(r._id))
      const left = r.movedOutOn && { months: Math.max(1, Math.round(daysBetween(r.movedIn, r.movedOutOn) / 30.4)), left: r.movedOutOn.slice(0, 4) }
      return { id: r._id, average: averageOf(r.scores), text: r.text, reply: replies.find((w) => w.review.equals(r._id))?.text, ...left, proof: r.proof, helpful: mine.length, voted: !!user && mine.some((v) => v.user.equals(user._id)) }
    }),
  }
}

// What the owner says beside the deposit record, once a checker has read it.
export const ownerSays = async (building) => (await OwnerWords.findOne({ building, review: null, status: 'passed' }).lean())?.text

// Only questions with an answer that a checker has read. The names of both stay with us.
export async function questionsOfPg(building) {
  const questions = await Question.find({ building }).sort('-createdAt').limit(100).lean()
  const answers = await Answer.find({ question: { $in: questions.map((q) => q._id) }, status: 'passed' }).sort('createdAt').lean()
  return questions.map((q) => ({ id: q._id, text: q.text, answers: answers.filter((a) => a.question.equals(q._id)).map((a) => a.text) })).filter((q) => q.answers.length)
}
