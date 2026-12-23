import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { RULES } from '../config/rules.js'
import { resultOf } from '../domain/caseState.js'
import { addDays, todayInIndia } from '../domain/dates.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { logActivity } from '../models/Activity.js'
import { Case } from '../models/Case.js'
import { CaseEvent } from '../models/CaseEvent.js'
import { Evidence } from '../models/Evidence.js'
import { Job } from '../models/Job.js'
import { OwnerClaim } from '../models/OwnerClaim.js'
import { OwnerFile } from '../models/OwnerFile.js'
import { Stay } from '../models/Stay.js'
import { move } from './checking.js'
import { together } from './together.js'

const TOLD = ['owner_notified', 'in_review', 'counted', 'disputed', 'excluded']
const hash = (env, claim, code) => createHmac('sha256', env.SESSION_SECRET).update(`owner code ${claim.id} ${code}`).digest()

export const pgsOf = (user) => OwnerClaim.distinct('building', { user, status: 'verified' })
export const hasOwner = async (building, not) => !!await OwnerClaim.exists({ building, status: 'verified', user: { $ne: not } })

// An admin called the public number of the PG. The code is shown once, to be read out on the phone.
export async function recordCall({ env, now, claim, staff, number, source }) {
  if (!['new', 'called'].includes(claim.status)) throw new HttpError(409, 'wrong_state')
  const code = String(randomInt(1_000_000)).padStart(6, '0')
  const at = new Date(now())
  await together(async (session) => {
    claim.set({ status: 'called', call: { by: staff.user._id, at, number, source }, code: { hash: hash(env, claim, code).toString('hex'), until: new Date(now() + RULES.ownerCodeMs), tries: 0 } })
    await claim.save({ session })
    await logActivity({ staff, at, session }, { action: 'called_owner', about: claim.building.name, detail: source })
  })
  return code
}

export async function enterCode({ env, now, claim, code }) {
  if (claim.status !== 'called') throw new HttpError(409, 'wrong_state')
  // Counted in the database before the check, so that many tries at once cannot get past the limit.
  const counted = await OwnerClaim.findOneAndUpdate({ _id: claim._id, status: 'called', 'code.tries': { $lt: RULES.ownerCodeTries }, 'code.until': { $gt: new Date(now()) } }, { $inc: { 'code.tries': 1 } }, { returnDocument: 'after' })
  if (!counted) throw new HttpError(409, 'code_over')
  if (!timingSafeEqual(hash(env, claim, code), Buffer.from(counted.code.hash, 'hex'))) throw new HttpError(400, 'wrong_code', { left: RULES.ownerCodeTries - counted.code.tries })
  await counted.set({ status: 'verified', verifiedAt: new Date(now()), code: undefined }).save()
}

export async function closeClaim({ now, claim, staff, reason }) {
  if (['refused', 'ended'].includes(claim.status)) throw new HttpError(409, 'wrong_state')
  const status = claim.status === 'verified' ? 'ended' : 'refused'
  const at = new Date(now())
  await together(async (session) => {
    await claim.set({ status, reason, code: undefined }).save({ session })
    await logActivity({ staff, at, session }, { action: `claim_${status}`, about: claim.building.name, reason })
  })
}

// ---- What an owner may see of a case ----

export async function ownerCase(pgs, id) {
  const doc = await Case.findById(id).populate([{ path: 'stay', select: 'movedIn deposit depositHow' }, { path: 'building', select: 'name' }])
  if (!doc || !TOLD.includes(doc.state) || !pgs.some((b) => b.equals(doc.building._id))) throw notFound()
  return doc
}

// Months instead of days, no name, no room, and only the files that the student agreed to.
export function showToOwner(doc, today) {
  const { state, onTime, ...money } = resultOf({ deposit: doc.stay.deposit, cuts: doc.cuts, refunds: doc.refunds, dueOn: doc.dueOn, today })
  const decided = ['counted', 'disputed', 'excluded'].includes(doc.state)
  return {
    id: doc._id, pg: doc.building.name, state: doc.state, result: state, onTime, owed: money.owed, returned: money.returned, deposit: doc.stay.deposit, paidBy: doc.stay.depositHow,
    from: doc.stay.movedIn.slice(0, 7), to: doc.movedOutOn.slice(0, 7), dueOn: doc.dueOn, replyBy: doc.replyBy,
    replies: doc.replies.map(({ kind, amount, on, text, file, at, appeal }) => ({ kind, amount, on, text, file: !!file, at, appeal })),
    canReply: !decided || (doc.state === 'counted' && !doc.appealAt), appealing: !!doc.appealAt, reason: decided ? doc.decision?.reason : undefined,
    files: doc.shared.filter((s) => s.agreed).map((s) => ({ id: s.file, type: s.type })),
  }
}

export async function replyToCase({ doc, user, body, now }) {
  const at = new Date(now())
  const appeal = doc.state === 'counted'
  if (!['owner_notified', 'in_review'].includes(doc.state) && !(appeal && !doc.appealAt)) throw new HttpError(409, 'wrong_state')
  // An appeal needs something new to look at.
  if (appeal && !body.file) throw new HttpError(400, 'file_missing')
  if (body.file && !await OwnerFile.exists({ _id: body.file, case: doc._id, owner: user._id })) throw new HttpError(400, 'invalid', { fields: [{ field: 'file', problem: 'unknown' }] })
  await together(async (session) => {
    doc.replies.push({ ...body, by: user._id, at, appeal: appeal || undefined })
    if (appeal) {
      // The case goes on counting while someone looks again. Otherwise an appeal alone would hide it.
      doc.set({ appealAt: at, votes: [] })
      await doc.save({ session })
      await CaseEvent.create([{ case: doc._id, action: 'appealed', from: doc.state, to: doc.state, who: user._id, at }], { session })
    } else if (doc.state === 'owner_notified' && body.kind !== 'will_pay') await move(doc, 'in_review', { who: user._id, now, action: 'owner_replied', session })
    else {
      await doc.save({ session })
      await CaseEvent.create([{ case: doc._id, action: 'owner_replied', from: doc.state, to: doc.state, who: user._id, at }], { session })
    }
  })
}

// ---- Route A: the student asks, and only a verified owner account can answer ----

export async function askOwner({ stay, now }) {
  if (!await hasOwner(stay.building, stay.student)) throw new HttpError(409, 'no_owner')
  if (stay.ownerAsk?.at || stay.verification.status === 'proven') throw new HttpError(409, 'already_asked')
  await stay.set('ownerAsk', { at: new Date(now()) }).save()
}

export async function answerStay({ stay, user, lived, now }) {
  const at = new Date(now())
  await together(async (session) => {
    stay.ownerAsk.set({ answer: lived ? 'yes' : 'no', answeredAt: at, by: user._id })
    // The rules of section 8: a verified owner account that confirms the building and the dates is enough.
    if (lived && stay.verification.status !== 'proven') stay.set('verification', { status: 'proven', route: 'A', askedAt: stay.verification.askedAt, by: user._id, at })
    await stay.save({ session })
  })
}

// Every verified owner of the PG gets one email. The page behind it shows the case.
export async function emailOwners(doc, now) {
  const owners = await OwnerClaim.distinct('user', { building: doc.building._id ?? doc.building, status: 'verified' })
  const date = addDays(todayInIndia(now()), RULES.ownerDays)
  for (const user of owners) {
    const key = `owner:${doc.id}:${user}:${doc.submittedAt?.getTime()}`
    await Job.updateOne({ key }, { $setOnInsert: { key, type: 'owner_case', stay: doc.stay._id ?? doc.stay, user, date } }, { upsert: true })
  }
}

// What waits for this owner in one PG.
export async function waitingFor(building, user) {
  const [cases, stays] = await Promise.all([
    Case.find({ building, state: { $in: TOLD } }).sort('-submittedAt').limit(100).populate([{ path: 'stay', select: 'movedIn deposit depositHow' }, { path: 'building', select: 'name' }]),
    // Never their own stay: that would be proof from nobody.
    Stay.find({ building, 'ownerAsk.at': { $exists: true }, 'ownerAsk.answer': { $exists: false }, student: { $ne: user } }).sort('ownerAsk.at').limit(100).lean(),
  ])
  const left = new Map((await Case.find({ stay: { $in: stays.map((s) => s._id) } }, 'stay movedOutOn').lean()).map((c) => [String(c.stay), c.movedOutOn]))
  return { cases, stays: stays.map((s) => ({ id: s._id, room: s.room, movedIn: s.movedIn, movedOut: left.get(String(s._id)) })) }
}

export const shareable = (stay) => Evidence.find({ stay, deletedAt: null, type: { $in: ['agreement', 'deposit_receipt', 'police_form'] } }).lean()
