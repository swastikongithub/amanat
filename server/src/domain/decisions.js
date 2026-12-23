import { RULES } from '../config/rules.js'

export const DECISIONS = ['counted', 'disputed', 'excluded']

// A case with nothing returned is the hardest thing to say about a PG, so two people must agree.
// The same goes for a case that the owner never heard about.
export const peopleNeeded = ({ points, ownerUnreached }) => (points === 0 || ownerUnreached ? RULES.peopleForHardCases : 1)

// What enough different people agree on, or null. Only the last word of each person counts.
export function outcomeOf(votes, needed) {
  const last = new Map(votes.map((v) => [String(v.reviewer), v.decision]))
  return DECISIONS.find((d) => [...last.values()].filter((v) => v === d).length >= needed) ?? null
}
