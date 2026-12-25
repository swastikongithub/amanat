import { createHmac } from 'node:crypto'
import { Case } from '../models/Case.js'
import { OldResult } from '../models/OldResult.js'

// Stays with a result when an account is deleted, only so that the same stay cannot count again. Without our secret nobody can
// tell whose it is. It is another one for each PG, so that two results never show that they come from one person.
// With a new SESSION_SECRET the old marks fit nobody any more.
export const markOf = (env, user, building) => createHmac('sha256', env.SESSION_SECRET).update(`one stay ${building} ${user.googleId}`).digest('base64url')

// Did a stay of this person in this PG, with days in common, already count, or is it being checked? In another record of
// theirs, or from before they deleted their account.
export async function alreadyCounted({ env, user, stay, doc, session }) {
  const { building, movedOutOn } = doc
  const others = await Case.find({ student: user._id, building, _id: { $ne: doc._id }, state: { $in: ['submitted', 'owner_notified', 'in_review', 'counted', 'disputed'] }, movedOutOn: { $gte: stay.movedIn } }, 'stay', { session }).populate('stay', 'movedIn').lean()
  if (others.some((c) => c.stay.movedIn <= movedOutOn)) return true
  return !!await OldResult.exists({ mark: markOf(env, user, building), movedIn: { $lte: movedOutOn }, movedOutOn: { $gte: stay.movedIn } }).session(session)
}
