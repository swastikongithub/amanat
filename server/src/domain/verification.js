import { RULES } from '../config/rules.js'
import { daysBetween } from './dates.js'

const PAPERS = ['agreement', 'police_form']

// Different months, each with a payment of its own. One transaction cannot stand for two months.
function countMonths(payments) {
  const used = new Set()
  const months = new Set()
  for (const { month, transactionId } of payments) {
    if (months.has(month) || (transactionId && used.has(transactionId))) continue
    months.add(month)
    if (transactionId) used.add(transactionId)
  }
  return months.size
}

// Did this student live there? "checked" always means that a person looked at the file and it showed what it must show.
// papers: { type, checked }. payments: { month, method, transactionId, checked, payeeKnown, fromPg }.
export function verifyStay({ stay, papers, payments, confirmation }) {
  const yes = (route) => ({ verified: true, route, missing: [] })

  // A: only a verified owner account counts. A link proves nothing, because the student could open it.
  if (confirmation?.ownerVerified === true && confirmation.building === stay.building
    && confirmation.movedIn === stay.movedIn && confirmation.movedOut === stay.movedOut) return yes('A')

  const paper = papers.some((p) => p.checked && PAPERS.includes(p.type))
  const during = payments.filter((p) => p.checked && p.month >= stay.movedIn.slice(0, 7) && (!stay.movedOut || p.month <= stay.movedOut.slice(0, 7)))
  const enough = (list) => countMonths(list) >= RULES.monthsNeeded
  const paid = enough(during.filter((p) => p.method !== 'cash' && p.payeeKnown))
  const receipts = enough(during.filter((p) => p.fromPg))

  if (paper && paid) return yes('B')
  if (paper && receipts) return yes('C')
  return { verified: false, route: null, missing: [!paper && 'paper', !paid && !receipts && 'months'].filter(Boolean) }
}

// Why we believe that an account belongs to the PG, or null.
export function payeeKnownBy({ onDocument, confirmedByOwner, verifiedStays, reviewerReason }) {
  if (onDocument) return 'document'
  if (confirmedByOwner) return 'owner'
  if (verifiedStays >= RULES.payeeSeenInStays) return 'stays'
  return reviewerReason?.trim() ? 'reviewer' : null
}

// Signs that a person must look at. A flag never refuses anything by itself.
// sameFiles: every other stay that holds one of these files, as { stay, student, sameStudent }.
export function fraudFlags({ sameFiles, startedOn, refundedOn, refundedInFull }) {
  const flags = []
  if (sameFiles.length) flags.push({ kind: 'same_file', stays: new Set(sameFiles.map((f) => f.stay)).size })
  const others = new Set(sameFiles.filter((f) => !f.sameStudent).map((f) => f.student))
  if (others.size) flags.push({ kind: 'shared_by_accounts', accounts: others.size + 1 })
  if (refundedInFull && refundedOn) {
    const days = daysBetween(startedOn, refundedOn)
    if (days < RULES.loggedLateDays) flags.push({ kind: 'logged_late', days })
  }
  return flags
}
