import { RULES } from '../config/rules.js'
import { resultOf } from '../domain/caseState.js'
import { addDays, todayInIndia } from '../domain/dates.js'
import { remindersOn } from '../domain/reminders.js'
import { scrub } from '../middleware/logger.js'
import { Case } from '../models/Case.js'
import { Job } from '../models/Job.js'
import { Payment } from '../models/Payment.js'
import { Stay } from '../models/Stay.js'
import { showDate, showMonth, words } from './words.js'

const byStay = (list) => Map.groupBy(list, (x) => String(x.stay))

// Writes down every email that is due. A key that exists already is left alone.
// shortcut: reads every finished stay each hour, ask the database for the due ones when there are thousands.
async function queue(today) {
  const stays = await Stay.find({ finished: true }).populate('student', 'reminders status').lean()
  const [cases, payments] = (await Promise.all([Case.find().lean(), Payment.find({}, 'stay month').lean()])).map(byStay)
  // Two days back as well, in case the server was away.
  const days = [0, 1, 2].map((n) => addDays(today, -n))
  const jobs = stays.filter((s) => s.student?.status === 'active').flatMap((s) => {
    const { leaveOn, noticeOn, movedOutOn, dueOn, cuts, refunds } = cases.get(String(s._id))?.[0] ?? {}
    // Not the state: a case that was sent can still be waiting for its money.
    const money = movedOutOn && resultOf({ deposit: s.deposit, cuts, refunds, dueOn, today })
    const stay = {
      ...s, id: String(s._id), leaveOn, noticeOn, movedOutOn, dueOn, months: (payments.get(String(s._id)) ?? []).map((p) => p.month),
      open: !!money && money.returned < money.owed,
    }
    return days.flatMap((day) => remindersOn({ stay, wants: { rent: true, notice: true, refund: true, ...s.student.reminders }, today: day }))
      .map(({ key, type, date }) => ({ key, type, date, stay: s._id, user: s.student._id }))
  })
  if (jobs.length) await Job.bulkWrite(jobs.map((job) => ({ updateOne: { filter: { key: job.key }, update: { $setOnInsert: job }, upsert: true } })), { ordered: false }).catch((err) => { if (err.code !== 11000) throw err })
}

function write(job, env) {
  const values = { pg: job.stay.building.name, date: job.type === 'rent' ? showMonth(job.date) : showDate(job.date) }
  return {
    key: job.key,
    to: job.user.email,
    subject: words(`email.${job.type}.subject`, values),
    text: [words(`email.${job.type}.text`, values), `${env.APP_URL}${job.type === 'owner_case' ? '/owner' : '/me'}`, ...(job.type === 'owner_case' ? [] : [words('email.stop')])].join('\n\n'),
  }
}

// Sends each waiting email once. Two servers can run this together: only one of them can claim a job.
// shortcut: if the server stops while it sends, that one email is not tried again, use the answer of the provider when that matters.
export async function runReminders({ env, email, now }) {
  await queue(todayInIndia(now()))
  for (const { _id } of await Job.find({ status: 'waiting' }, '_id').lean()) {
    const job = await Job.findOneAndUpdate({ _id, status: 'waiting' }, { status: 'sending', $inc: { attempts: 1 } }, { returnDocument: 'after' })
      .populate([{ path: 'user', select: 'email' }, { path: 'stay', select: 'building', populate: { path: 'building', select: 'name' } }])
    if (!job) continue
    if (!job.user || !job.stay) { await job.deleteOne(); continue }
    try {
      await email.send(write(job, env))
      job.status = 'sent'
    } catch (err) {
      job.status = job.attempts < RULES.emailAttempts ? 'waiting' : 'failed'
      job.lastError = scrub(err.message)
    }
    await job.save()
  }
}
