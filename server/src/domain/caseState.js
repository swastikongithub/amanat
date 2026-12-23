import { RULES } from '../config/rules.js'
import { addDays } from './dates.js'

const RESULTS = ['refunded_full', 'refunded_part', 'not_refunded']
export const STATES = ['active', 'notice_given', 'moved_out', 'refund_due', ...RESULTS, 'submitted', 'owner_notified', 'in_review', 'counted', 'disputed', 'excluded']
const SENT = STATES.slice(STATES.indexOf('submitted'))

const NEXT = {
  active: ['notice_given', 'moved_out'],
  // Going back is for a mistake, before anything was sent.
  notice_given: ['moved_out', 'active'],
  moved_out: ['refund_due', 'refunded_full', 'refunded_part', 'active', 'notice_given'],
  refund_due: [...RESULTS, 'moved_out', 'active', 'notice_given'],
  // A student may take a case back until it is decided.
  submitted: ['owner_notified', ...RESULTS],
  owner_notified: ['in_review', ...RESULTS],
  in_review: ['counted', 'disputed', 'excluded', ...RESULTS],
  // Left out: the student may send it again with better proof.
  excluded: RESULTS,
  // After an appeal with new proof.
  counted: ['disputed', 'excluded'],
}

export function canMove(from, to) {
  // Once there is a result, it can be sent. A later refund always reopens it, from any later state.
  if (RESULTS.includes(from) && to === 'submitted') return true
  if ((RESULTS.includes(from) || SENT.includes(from)) && ['refunded_full', 'refunded_part'].includes(to)) return true
  return NEXT[from]?.includes(to) ?? false
}

export const isSent = (state) => SENT.includes(state)

// The date agreed in writing. If there is none, our own rule of 30 days: a product rule, not a law.
export const dueDate = ({ movedOutOn, refundDays }) => addDays(movedOutOn, refundDays ?? RULES.refundDays)

const sum = (list) => list.reduce((total, { amount }) => total + amount, 0)

// What happened to the deposit so far. Only cuts that the student accepted lower what is owed.
export function resultOf({ deposit, cuts, refunds, dueOn, today }) {
  const owed = Math.max(0, deposit - sum(cuts.filter((c) => c.response === 'accepted')))
  const returned = sum(refunds)
  let soFar = 0
  const last = owed === 0 ? null : [...refunds].sort((a, b) => a.on.localeCompare(b.on)).find((r) => (soFar += r.amount) >= owed)
  const full = returned >= owed
  const state = full ? 'refunded_full' : returned > 0 ? 'refunded_part'
    : today >= addDays(dueOn, RULES.notRefundedAfterDays) ? 'not_refunded' : today >= dueOn ? 'refund_due' : 'moved_out'
  return { state, owed, returned, fullOn: last?.on, onTime: full && (!last || last.on <= dueOn) }
}
