import { dueDate, isSent, resultOf } from '../domain/caseState.js'
import { addDays, todayInIndia } from '../domain/dates.js'
import { limitDate } from '../domain/reminders.js'
import { RULES } from '../config/rules.js'
import { HttpError } from '../middleware/errors.js'
import { Case } from '../models/Case.js'
import { CaseEvent } from '../models/CaseEvent.js'
import { together } from './together.js'

const result = (doc, stay, today) => resultOf({ deposit: stay.deposit, cuts: doc.cuts, refunds: doc.refunds, dueOn: doc.dueOn, today })

// Works out the due date and the state again from the facts.
function settle(doc, stay, today) {
  doc.dueOn = doc.movedOutOn ? dueDate({ movedOutOn: doc.movedOutOn, refundDays: stay.refundDays }) : undefined
  if (!doc.movedOutOn) return doc.noticeOn ? 'notice_given' : 'active'
  return result(doc, stay, today).state
}

// Changes a case and writes the change down, both or neither. If `change` answers false, there is nothing to change.
export function changeCase({ stay, who, action, now, reason }, change) {
  return together(async (session) => {
    const found = await Case.findOne({ stay: stay._id }, null, { session })
    const doc = found ?? new Case({ stay: stay._id, student: stay.student, building: stay.building })
    const from = doc.state
    // After it was sent, only money that comes back may change the result. A message to the PG changes nothing about it.
    const isMessage = action.startsWith('sent_')
    if (isSent(from) && action !== 'refund' && !isMessage) throw new HttpError(409, 'locked')
    if (change(doc) === false) return doc
    doc.building = stay.building
    const stays = isSent(from) && isMessage
    if (!stays) doc.state = settle(doc, stay, todayInIndia(now()))
    await doc.save({ session })
    const line = { case: doc._id, who, at: new Date(now()) }
    await CaseEvent.create([{ ...line, action, from, to: doc.state, reason }], { session })
    if (isSent(from) && !stays) {
      // More money came back. The case goes to the checkers again by itself, so that the PG gets the better result.
      await CaseEvent.create([{ ...line, action: 'sent_again', from: doc.state, to: 'submitted' }], { session })
      await doc.set({ state: 'submitted', submittedAt: new Date(now()), points: undefined, countedAt: undefined, votes: [], notices: [], notifiedOn: undefined, replyBy: undefined, ownerUnreached: undefined, replies: [], shared: [], appealAt: undefined }).save({ session })
    }
    return doc
  })
}

// Some changes need only time: the due date passes, or 30 days after it. Runs every hour, and writes each change once.
export async function syncCases({ now }) {
  const today = todayInIndia(now())
  for (const doc of await Case.find({ state: { $in: ['moved_out', 'refund_due'] } }).populate('stay')) {
    const to = settle(doc, doc.stay, today)
    if (to === doc.state) continue
    await together(async (session) => {
      const done = await Case.updateOne({ _id: doc._id, state: doc.state }, { state: to }, { session })
      if (done.modifiedCount) await CaseEvent.create([{ case: doc._id, action: 'time', from: doc.state, to, at: new Date(now()) }], { session })
    })
  }
}

// What the student sees. The state is worked out for today, so it is right even before the hourly round.
export function showCase(doc, stay, today) {
  if (!doc) return { state: 'active', cuts: [], checks: [], refunds: [], sent: [], replies: [], shared: [] }
  const { leaveOn, noticeOn, movedOutOn, dueOn, submittedAt, replyBy } = doc
  const money = movedOutOn ? result(doc, stay, today) : {}
  return {
    leaveOn, noticeOn, movedOutOn, dueOn, submittedAt, replyBy, result: money.state, ...money,
    state: movedOutOn && !isSent(doc.state) ? money.state : doc.state,
    noticeBy: leaveOn && addDays(leaveOn, -(stay.noticeDays ?? RULES.noticeDays)),
    limitOn: dueOn && limitDate(dueOn),
    // The reason only: who decided stays between staff.
    reason: ['counted', 'disputed', 'excluded'].includes(doc.state) ? doc.decision?.reason : undefined,
    cuts: doc.cuts, checks: doc.checks, sent: doc.sent,
    // What the owner answered, and the files that a checker would like the owner to see.
    replies: doc.replies?.map(({ kind, amount, on, text, file, at, appeal }) => ({ kind, amount, on, text, file: !!file, at, appeal })) ?? [],
    shared: doc.shared?.map(({ file, type, agreed }) => ({ file, type, agreed })) ?? [],
    refunds: doc.refunds.map(({ _id, amount, on }) => ({ id: _id, amount, on })),
  }
}
