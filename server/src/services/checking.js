import { RULES } from '../config/rules.js'
import { canMove, isSent, resultOf } from '../domain/caseState.js'
import { addDays, daysBetween, todayInIndia } from '../domain/dates.js'
import { outcomeOf, peopleNeeded } from '../domain/decisions.js'
import { pointsFor } from '../domain/scoring.js'
import { fraudFlags, payeeKnownBy, verifyStay } from '../domain/verification.js'
import { HttpError, notFound } from '../middleware/errors.js'
import { logActivity } from '../models/Activity.js'
import { Building } from '../models/Building.js'
import { Case } from '../models/Case.js'
import { CaseEvent } from '../models/CaseEvent.js'
import { Declaration } from '../models/Declaration.js'
import { Evidence } from '../models/Evidence.js'
import { OwnerClaim } from '../models/OwnerClaim.js'
import { Payment } from '../models/Payment.js'
import { Stay } from '../models/Stay.js'
import { StudentReview } from '../models/StudentReview.js'
import { alreadyCounted } from './oneStay.js'
import { together } from './together.js'

// Moves a case one step, along the arrows of the brief only, and writes it down.
export async function move(doc, to, { who, now, action, reason, session }) {
  if (!canMove(doc.state, to)) throw new HttpError(409, 'wrong_state')
  const from = doc.state
  doc.state = to
  await doc.save({ session })
  await CaseEvent.create([{ case: doc._id, action, from, to, who, at: new Date(now()), reason }], { session })
}

const resultToday = (doc, stay, today) => resultOf({ deposit: stay.deposit, cuts: doc.cuts, refunds: doc.refunds, dueOn: doc.dueOn, today })
const pointsToday = (doc, stay, today) => pointsFor({ ...resultToday(doc, stay, today), overdue: today >= addDays(doc.dueOn, RULES.notRefundedAfterDays) })

const forget = (doc) => doc.set({ votes: [], notices: [], notifiedOn: undefined, replyBy: undefined, ownerUnreached: undefined, points: undefined, countedAt: undefined, replies: [], shared: [], appealAt: undefined })

// ---- The student sends a case, or takes it back ----

export async function sendCase({ env, user, stay, now }) {
  const today = todayInIndia(now())
  await together(async (session) => {
    const doc = await Case.findOne({ stay: stay._id }, null, { session })
    if (doc && isSent(doc.state)) throw new HttpError(409, 'already_sent')
    const result = doc?.movedOutOn && resultToday(doc, stay, today)
    if (!result || !['refunded_full', 'refunded_part', 'not_refunded'].includes(result.state)) throw new HttpError(409, 'no_result_yet')
    if (!result.owed) throw new HttpError(409, 'nothing_owed')
    if (await alreadyCounted({ env, user, stay, doc, session })) throw new HttpError(409, 'already_counted')
    // Time may have changed the state since the last round.
    if (doc.state !== result.state) await move(doc, result.state, { now, action: 'time', session })
    forget(doc).set({ submittedAt: new Date(now()), tracked: daysBetween(stay.movedIn, todayInIndia(stay.startedAt)) <= RULES.trackedDays })
    await move(doc, 'submitted', { who: stay.student, now, action: 'sent', session })
    if (stay.verification.status !== 'proven') await stay.set('verification', { status: 'asked', askedAt: new Date(now()) }).save({ session })
  })
}

export async function takeBackCase({ stay, now }) {
  await together(async (session) => {
    const doc = await Case.findOne({ stay: stay._id }, null, { session })
    if (!doc || !['submitted', 'owner_notified', 'in_review', 'excluded'].includes(doc.state)) throw new HttpError(409, 'locked')
    forget(doc).set('submittedAt', undefined)
    await move(doc, resultToday(doc, stay, todayInIndia(now())).state, { who: stay.student, now, action: 'taken_back', session })
    // Nobody looks at the proof any more, unless a review of this stay waits for it. What was decided already stays.
    if (!await StudentReview.exists({ stay: stay._id, status: 'waiting', deletedAt: null }).session(session)) {
      await Stay.updateOne({ _id: stay._id, 'verification.status': 'asked' }, { verification: { status: 'none' } }, { session })
    }
  })
}

// ---- Nobody checks a PG that they have a link to ----

// Living there or running it: both are a link.
const isLinked = async (user, building) => !!await Stay.exists({ student: user, building }) || !!await OwnerClaim.exists({ user, building })

export async function declare({ staff, building, free, now }) {
  const who = { reviewer: staff.user._id, building }
  const linked = await isLinked(staff.user._id, building)
  const old = await Declaration.findOne(who)
  if (old && !old.free && free) throw new HttpError(403, 'conflict')
  await Declaration.updateOne(who, { free: free && !linked, at: new Date(now()) }, { upsert: true })
  if (linked) throw new HttpError(403, 'conflict')
}

// Runs before anything about a stay, a case or a review leaves the server.
export async function mustBeFree({ staff, building }) {
  const said = await Declaration.findOne({ reviewer: staff.user._id, building: building._id }).lean()
  if (!said) throw new HttpError(403, 'declare_first', { pg: building.name })
  if (!said.free || await isLinked(staff.user._id, building._id)) throw new HttpError(403, 'conflict', { pg: building.name })
}

// ---- Proof of a stay ----

// Other stays that hold the same file.
async function sameFiles(stay, evidence) {
  const twins = await Evidence.find({ sha256: { $in: evidence.map((e) => e.sha256) }, stay: { $ne: stay._id }, deletedAt: null }, 'stay student').lean()
  return twins.map((t) => ({ stay: String(t.stay), student: String(t.student), sameStudent: t.student.equals(stay.student) }))
}

export async function flagsFor(stay, doc, today) {
  const evidence = await Evidence.find({ stay: stay._id, deletedAt: null }, 'sha256').lean()
  const result = doc?.movedOutOn && resultToday(doc, stay, today)
  return fraudFlags({ sameFiles: await sameFiles(stay, evidence), startedOn: todayInIndia(stay.startedAt), refundedOn: result?.fullOn, refundedInFull: result?.state === 'refunded_full' })
}

// Which accounts we already know belong to this PG, and why.
export async function knownPayees(building, names) {
  const stays = await Stay.distinct('_id', { building: building._id, 'verification.status': 'proven' })
  const seen = await Payment.aggregate([{ $match: { stay: { $in: stays }, checked: true, payee: { $in: names } } }, { $group: { _id: { payee: '$payee', stay: '$stay' } } }, { $group: { _id: '$_id.payee', stays: { $sum: 1 } } }])
  return new Map(names.map((name) => {
    const old = building.payees.find((p) => p.name === name)
    const by = payeeKnownBy({ onDocument: old?.by === 'document', confirmedByOwner: old?.by === 'owner', verifiedStays: seen.find((s) => s._id === name)?.stays ?? 0, reviewerReason: old?.by === 'reviewer' ? old.reason : undefined })
    return [name, by]
  }))
}

// The checker says what they saw on the files. Whether that proves the stay is up to the rules alone.
export async function decideStay({ stay, staff, body, now }) {
  if (stay.verification.status !== 'asked') throw new HttpError(409, 'wrong_state')
  const at = new Date(now())
  const save = (verification, more) => together(async (session) => {
    await more?.(session)
    await stay.set('verification', { ...verification, askedAt: stay.verification.askedAt, by: staff.user._id, at }).save({ session })
    await logActivity({ staff, at, session }, { action: `stay_${verification.status}`, about: stay.building.name, reason: body.reason || undefined })
  })
  if (body.decision === 'refused') return save({ status: 'refused', reason: body.reason })

  const [evidence, payments, building] = await Promise.all([Evidence.find({ stay: stay._id, deletedAt: null }).lean(), Payment.find({ stay: stay._id }).lean(), Building.findById(stay.building._id)])
  const known = await knownPayees(building, [...new Set(payments.map((p) => p.payee).filter(Boolean))])
  for (const p of body.payees) known.set(p.name, known.get(p.name) ?? payeeKnownBy({ onDocument: p.onDocument, verifiedStays: 0, reviewerReason: p.reason }))
  const doc = await Case.findOne({ stay: stay._id }).lean()
  const hasFile = (p) => evidence.some((e) => p.evidence?.equals(e._id))
  const seen = (p) => (body.months.includes(p.month) || body.receipts.includes(p.month)) && hasFile(p)
  const result = verifyStay({
    stay: { building: String(building._id), movedIn: stay.movedIn, movedOut: doc?.movedOutOn },
    papers: evidence.filter((e) => body.papers.includes(String(e._id))).map((e) => ({ type: e.type, checked: true })),
    payments: payments.map((p) => ({ month: p.month, method: p.method, transactionId: p.transactionId, checked: seen(p), payeeKnown: !!known.get(p.payee), fromPg: body.receipts.includes(p.month) })),
    confirmation: null,
  })
  if (!result.verified) throw new HttpError(409, 'not_proven', { missing: result.missing })
  await save({ status: 'proven', route: result.route }, async (session) => {
    await Payment.bulkWrite(payments.map((p) => ({ updateOne: { filter: { _id: p._id }, update: { checked: seen(p) } } })), { session })
    await Evidence.updateMany({ _id: { $in: body.papers }, stay: stay._id }, { checked: true }, { session })
    for (const p of body.payees.filter((x) => known.get(x.name) && !building.payees.some((old) => old.name === x.name))) building.payees.push({ name: p.name, by: p.onDocument ? 'document' : 'reviewer', reason: p.reason?.trim() || undefined, at })
    await building.save({ session })
  })
}

// ---- Reviews ----

const PROOF = { A: ['owner'], B: ['agreement', 'payments'], C: ['agreement', 'receipts'] }

export async function decideReview({ review, staff, decision, reason, now }) {
  if (review.status !== 'waiting') throw new HttpError(409, 'wrong_state')
  if (decision === 'passed') mustBeProven(review.stay)
  await together(async (session) => {
    await review.set({ status: decision, reason: decision === 'refused' ? reason : undefined, proof: decision === 'passed' ? PROOF[review.stay.verification.route] : [] }).save({ session })
    await logActivity({ staff, at: new Date(now()), session }, { action: `review_${decision}`, about: review.building.name, reason })
  })
}

// Someone reported a review. Only a person decides, and a bad review is no reason to remove one.
export async function decideReport({ review, staff, decision, reason, now }) {
  if (!review.reports.length) throw new HttpError(409, 'wrong_state')
  const at = new Date(now())
  await together(async (session) => {
    if (decision === 'remove') review.set({ status: 'removed', removal: { reason, by: staff.user._id, at } })
    await review.set('reports', []).save({ session })
    await logActivity({ staff, at, session }, { action: `report_${decision}`, about: review.building.name, reason })
  })
}

// What an owner wants to say in public.
export async function decideWords({ words, staff, decision, reason, now }) {
  if (words.status === decision) throw new HttpError(409, 'wrong_state')
  await together(async (session) => {
    await words.set({ status: decision, reason: decision === 'refused' ? reason : undefined }).save({ session })
    await logActivity({ staff, at: new Date(now()), session }, { action: `words_${decision}`, about: words.building.name, reason })
  })
}

export async function decideAnswer({ answer, staff, decision, reason, now }) {
  if (answer.status === decision) throw new HttpError(409, 'wrong_state')
  await together(async (session) => {
    await answer.set({ status: decision, reason: decision === 'refused' ? reason : undefined }).save({ session })
    await logActivity({ staff, at: new Date(now()), session }, { action: `answer_${decision}`, about: answer.question.building.name, reason })
  })
}

// ---- A case ----

export const caseWithStay = async (id) => {
  const doc = await Case.findById(id).populate([{ path: 'stay' }, { path: 'building', select: 'name phone' }])
  if (!doc || !isSent(doc.state)) throw notFound()
  return doc
}

const mustBeProven = (stay) => { if (stay.verification.status !== 'proven') throw new HttpError(409, 'stay_not_proven') }

export const needed = (doc, today) => peopleNeeded({ points: pointsToday(doc, doc.stay, today), ownerUnreached: doc.ownerUnreached })

// An admin told the owner, or tried to. After two tries that failed, the case goes on without them.
export async function tellOwner({ doc, staff, body, now }) {
  mustBeProven(doc.stay)
  // The answer was lost and the same call came again: it is written down already.
  if (body.id && doc.notices.some((n) => n.call === body.id)) return
  if (doc.state !== 'submitted') throw new HttpError(409, 'wrong_state')
  const today = todayInIndia(now())
  await together(async (session) => {
    doc.notices.push({ how: body.how, reached: body.reached, note: body.note, on: today, by: staff.user._id, call: body.id })
    const step = { who: staff.user._id, now, session }
    if (body.reached) {
      doc.set({ notifiedOn: today, replyBy: addDays(today, RULES.ownerDays) })
      await move(doc, 'owner_notified', { ...step, action: 'owner_told' })
    } else if (doc.notices.filter((n) => !n.reached).length >= 2) {
      doc.set({ ownerUnreached: true })
      await move(doc, 'owner_notified', { ...step, action: 'owner_unreached' })
      await move(doc, 'in_review', { ...step, action: 'owner_unreached' })
    } else await doc.save({ session })
    await logActivity({ staff, at: new Date(now()), session }, { action: body.reached ? 'told_owner' : 'owner_unreached', about: doc.building.name, reason: body.note })
  })
}

export async function decideCase({ doc, staff, decision, reason, now }) {
  mustBeProven(doc.stay)
  const appeal = doc.state === 'counted' && doc.appealAt
  if (doc.state !== 'in_review' && !appeal) throw new HttpError(409, doc.state === 'owner_notified' ? 'too_early' : 'wrong_state')
  const today = todayInIndia(now())
  const points = pointsToday(doc, doc.stay, today)
  let outcome
  await together(async (session) => {
    doc.votes = [...doc.votes.filter((v) => !v.reviewer.equals(staff.user._id)), { reviewer: staff.user._id, decision, reason, at: new Date(now()) }]
    outcome = outcomeOf(doc.votes, needed(doc, today))
    if (outcome) {
      doc.set({ points: points ?? undefined, rulesVersion: RULES.rulesVersion, decision: { reason }, appealAt: undefined })
      const step = { who: staff.user._id, now, reason, session }
      // An appeal that changes nothing leaves the case, and the day it began to count, as they were.
      if (appeal && outcome === 'counted') {
        await doc.save({ session })
        await CaseEvent.create([{ case: doc._id, action: 'appeal_refused', from: 'counted', to: 'counted', who: staff.user._id, at: new Date(now()), reason }], { session })
      } else await move(doc.set({ countedAt: new Date(now()) }), outcome, { ...step, action: 'decided' })
    } else await doc.save({ session })
    await logActivity({ staff, at: new Date(now()), session }, { action: `case_${decision}`, about: doc.building.name, reason })
  })
  if (outcome) return { state: outcome }
  const same = Math.max(...['counted', 'disputed', 'excluded'].map((d) => doc.votes.filter((v) => v.decision === d).length))
  return { state: doc.state, waitingFor: needed(doc, today) - same }
}

// The owner's seven days are over: they can reply until the end of the day that we told them. Runs every hour.
export async function moveCases({ now }) {
  for (const doc of await Case.find({ state: 'owner_notified', replyBy: { $lt: todayInIndia(now()) } })) {
    await together((session) => move(doc, 'in_review', { now, action: 'time', session }))
  }
}

// What a checker sees under "What the rules found".
export async function findings(doc, today) {
  const { stay } = doc
  const payments = await Payment.find({ stay: stay._id }).lean()
  return {
    route: stay.verification.route, months: new Set(payments.filter((p) => p.checked).map((p) => p.month)).size,
    daysSinceDue: daysBetween(doc.dueOn, today), points: pointsToday(doc, stay, today), needed: needed(doc, today), votes: doc.votes.length, flags: await flagsFor(stay, doc, today),
  }
}
