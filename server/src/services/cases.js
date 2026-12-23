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

// Changes a case and writes the change down, both or neither.
export function changeCase({ stay, who, action, now, reason }, change) {
  return together(async (session) => {
    const found = await Case.findOne({ stay: stay._id }, null, { session })
    const doc = found ?? new Case({ stay: stay._id, student: stay.student, building: stay.building })
    const from = doc.state
    // After it was sent, only money that comes back may change a case.
    if (isSent(from) && action !== 'refund') throw new HttpError(409, 'locked')
    change(doc)
    doc.building = stay.building
    doc.state = settle(doc, stay, todayInIndia(now()))
    await doc.save({ session })
    await CaseEvent.create([{ case: doc._id, action, from, to: doc.state, who, at: new Date(now()), reason }], { session })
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
  if (!doc) return { state: 'active', cuts: [], checks: [], refunds: [], sent: [] }
  const { leaveOn, noticeOn, movedOutOn, dueOn } = doc
  const money = movedOutOn ? result(doc, stay, today) : {}
  return {
    leaveOn, noticeOn, movedOutOn, dueOn, ...money,
    state: movedOutOn && !isSent(doc.state) ? money.state : doc.state,
    noticeBy: leaveOn && addDays(leaveOn, -(stay.noticeDays ?? RULES.noticeDays)),
    limitOn: dueOn && limitDate(dueOn),
    cuts: doc.cuts, checks: doc.checks, sent: doc.sent,
    refunds: doc.refunds.map(({ _id, amount, on }) => ({ id: _id, amount, on })),
  }
}
