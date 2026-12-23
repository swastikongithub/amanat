import { RULES } from '../config/rules.js'

const one = (n) => Math.floor(n * 10 + 0.5 + 1e-9) / 10
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length

export const averageOf = (scores) => one(mean(scores))

// The score of a PG. It has nothing to do with the deposit rating.
export function reviewScore(reviews) {
  if (reviews.length < RULES.reviewsForScore) return { count: reviews.length }
  return { count: reviews.length, score: one(mean(reviews.map((r) => mean(r.scores)))), parts: reviews[0].scores.map((_, i) => one(mean(reviews.map((r) => r.scores[i])))) }
}

export const showsReview = (review, { movedOutOn }) => review.status === 'passed' && !review.deletedAt && (review.when === 'now' || !!movedOutOn)
