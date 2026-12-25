import { RULES } from '../config/rules.js'
import { resultOf } from '../domain/caseState.js'
import { realCost } from '../domain/cost.js'
import { todayInIndia } from '../domain/dates.js'
import { ownerView, recordOf } from '../domain/scoring.js'
import { Building } from '../models/Building.js'
import { Case } from '../models/Case.js'
import { CaseEvent } from '../models/CaseEvent.js'
import { OldResult } from '../models/OldResult.js'
import { Payment } from '../models/Payment.js'
import { RatingSnapshot } from '../models/RatingSnapshot.js'
import { Stay } from '../models/Stay.js'
import { OwnerFile } from '../models/OwnerFile.js'
import { removeFiles } from './files.js'
import { markOf } from './oneStay.js'
import { together } from './together.js'

// What a record needs to know about one case. No student, no stay.
function factsOf(c, today) {
  const { returned, fullOn } = resultOf({ deposit: c.stay.deposit, cuts: c.cuts, refunds: c.refunds, dueOn: c.dueOn, today })
  return { building: c.building, state: c.state, points: c.points, tracked: c.tracked, movedOutOn: c.movedOutOn, deposit: c.stay.deposit, returned, fullOn, countedAt: c.countedAt, told: !!c.notifiedOn, replied: !!c.replies?.length }
}

// Someone deletes their account. What already counts for a PG stays, without them.
export async function forgetCases({ env, files }, user, today) {
  const student = user._id
  await removeFiles(files, await OwnerFile.find({ case: { $in: await Case.distinct('_id', { student }) } }))
  await together(async (session) => {
    const counted = await Case.find({ student, state: { $in: ['counted', 'disputed'] } }, null, { session }).populate('stay', 'deposit movedIn').lean()
    await OldResult.insertMany(counted.map((c) => ({ ...factsOf(c, today), mark: markOf(env, user, c.building), movedIn: c.stay.movedIn })), { session })
    await CaseEvent.deleteMany({ case: { $in: await Case.distinct('_id', { student }).session(session) } }, { session })
    await Case.deleteMany({ student }, { session })
  })
}

const group = (list, key) => Map.groupBy(list, (x) => String(x[key]))

// Ratings change once a month, on the 1st, so that the day of a change does not point to a student.
// If the server was away on the 1st, the next round catches up, and still leaves out anything newer.
export async function publishMonth({ now }) {
  const month = todayInIndia(now()).slice(0, 7)
  const buildings = await Building.find({}, 'operator').lean()
  if (await RatingSnapshot.countDocuments({ month, kind: 'building' }) >= buildings.length) return
  const first = `${month}-01`
  const start = new Date(`${first}T00:00:00+05:30`)

  const [cases, old, stays] = await Promise.all([
    Case.find({ countedAt: { $lt: start }, state: { $in: ['counted', 'disputed'] } }).populate('stay', 'deposit').lean(),
    OldResult.find({ countedAt: { $lt: start } }).lean(),
    Stay.find({ 'verification.status': 'proven', 'verification.at': { $lt: start } }, 'building').lean(),
  ])
  const payments = group(await Payment.find({ stay: { $in: stays.map((s) => s._id) }, checked: true }).lean(), 'stay')
  const byPg = group([...cases.map((c) => factsOf(c, first)), ...old], 'building')
  const staysByPg = group(stays, 'building')
  const line = (subject, kind, list, cost) => ({ subject, kind, month, record: { ...recordOf(list, first), month }, ...ownerView(list, first), ...(cost && { cost }), rulesVersion: RULES.rulesVersion })

  const lines = buildings.map((b) => line(b._id, 'building', byPg.get(String(b._id)) ?? [], realCost((staysByPg.get(String(b._id)) ?? []).map((s) => payments.get(String(s._id)) ?? []))))
  for (const [operator, theirs] of group(buildings.filter((b) => b.operator), 'operator')) lines.push(line(operator, 'operator', theirs.flatMap((b) => byPg.get(String(b._id)) ?? [])))
  if (!lines.length) return
  await RatingSnapshot.bulkWrite(lines.map((l) => ({ updateOne: { filter: { subject: l.subject, month }, update: { $setOnInsert: l }, upsert: true } })), { ordered: false })
    // Two servers at once: the unique index keeps one copy.
    .catch((err) => { if (err.code !== 11000) throw err })
}
