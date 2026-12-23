import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import sharp from 'sharp'
import { RULES } from '../config/rules.js'
import { addMonths, todayInIndia } from '../domain/dates.js'
import { HttpError } from '../middleware/errors.js'
import { Case } from '../models/Case.js'
import { Evidence } from '../models/Evidence.js'
import { OldResult } from '../models/OldResult.js'
import { OwnerFile } from '../models/OwnerFile.js'
import { Upload } from '../models/Upload.js'
import { User } from '../models/User.js'
import { removeReviews } from './publicInfo.js'

const starts = (body, bytes, at = 0) => body.subarray(at, at + bytes.length).equals(Buffer.from(bytes))

// The first bytes say what a file really is. Its name says nothing.
function realType(body) {
  if (starts(body, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (starts(body, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (starts(body, 'RIFF') && starts(body, 'WEBP', 8)) return 'image/webp'
  if (starts(body, '%PDF-')) return 'application/pdf'
  return null
}

const wrongType = () => new HttpError(415, 'wrong_type')

// Drawing the picture again leaves out location data, and fails if it was never a picture.
const safeCopy = (body) => sharp(body).rotate().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
  .catch(() => { throw wrongType() })

const throwAway = async (files, upload) => {
  await Promise.all(upload.parts.map((key) => files.remove(key)))
  await upload.deleteOne()
}

// Checks what the file really is, keeps it, and makes the copy that people see.
export async function saveFile({ files, now }, body, folder, { onlyPhotos } = {}) {
  const mime = realType(body)
  if (!mime || (onlyPhotos && mime === 'application/pdf')) throw wrongType()
  const copy = mime === 'application/pdf' ? null : await safeCopy(body)
  const key = `${folder}/${randomUUID()}`
  await files.put(key, body)
  if (copy) await files.put(`${key}.copy`, copy)
  return { mime, size: body.length, sha256: createHash('sha256').update(body).digest('hex'), key, copyKey: copy ? `${key}.copy` : undefined, uploadedAt: new Date(now()) }
}

async function finish(deps, upload, student) {
  const body = Buffer.concat(await Promise.all(upload.parts.map((key) => deps.files.get(key))))
  try {
    const saved = await saveFile(deps, body, `proof/${upload.stay}`, { onlyPhotos: upload.type === 'room_photo' })
    return await Evidence.create({ ...saved, stay: upload.stay, student, type: upload.type, area: upload.area, lastDay: upload.lastDay })
  } finally {
    await throwAway(deps.files, upload)
  }
}

// Adds one part. When the last one is in, the file is checked and saved.
export async function addPart(deps, upload, at, part, student) {
  if (at !== upload.received) throw new HttpError(409, 'wrong_place', { at: upload.received })
  if (at + part.length > upload.size) throw new HttpError(413, 'too_large')
  if (part.length) {
    const key = `parts/${upload.id}/${randomUUID()}`
    await deps.files.put(key, part)
    // Only one of two equal parts can win, even if they arrive at the same moment.
    const next = await Upload.findOneAndUpdate({ _id: upload._id, received: at }, { $inc: { received: part.length }, $push: { parts: key } }, { returnDocument: 'after' })
    if (!next) {
      await deps.files.remove(key)
      throw new HttpError(409, 'wrong_place')
    }
    upload = next
  }
  return upload.received < upload.size ? { at: upload.received } : { evidence: await finish(deps, upload, student) }
}

const linkKey = (env) => createHmac('sha256', env.SESSION_SECRET).update('private file links').digest()
const sign = (env, file, viewer, until) => createHmac('sha256', linkKey(env)).update(`${file}.${viewer}.${until}`).digest('base64url')

// A link opens one file, for one person, for five minutes.
export function makeLink({ env, now }, file, viewer) {
  const until = now() + RULES.linkMs
  return `/api/files/${file}?${new URLSearchParams({ until, sig: sign(env, file, viewer, until) })}`
}

export function checkLink({ env, now }, file, viewer, { until, sig }) {
  if (typeof sig !== 'string' || !/^\d+$/.test(until) || Number(until) < now()) return false
  const [given, right] = [Buffer.from(sig), Buffer.from(sign(env, file, viewer, until))]
  return given.length === right.length && timingSafeEqual(given, right)
}

export async function removeFiles(files, list) {
  for (const file of list) {
    await Promise.all([files.remove(file.key), file.copyKey && files.remove(file.copyKey)])
    await file.deleteOne()
  }
}

// Removes for good what was deleted, or never finished, more than a day ago.
export async function purge({ files, now }) {
  const before = new Date(now() - RULES.undoMs)
  await removeFiles(files, await Evidence.find({ deletedAt: { $lt: before } }))
  for (const upload of await Upload.find({ startedAt: { $lt: before } })) await throwAway(files, upload)
  await removeReviews({ deletedAt: { $lt: before } })
  // Receipts of an owner that no reply uses: never sent, or the case started again.
  await removeFiles(files, await OwnerFile.find({ uploadedAt: { $lt: before }, _id: { $nin: await Case.distinct('replies.file') } }))
}

// Deletes the files of cases that closed long ago. A case is closed when it was decided, or when all the money came back.
export async function forgetOldProof({ files, now }) {
  const day = addMonths(todayInIndia(now()), -RULES.keepProofMonths)
  const closed = await Case.find({ $or: [{ state: { $in: ['counted', 'disputed', 'excluded'] }, countedAt: { $lt: new Date(`${day}T00:00:00+05:30`) } }, { state: 'refunded_full', movedOutOn: { $lt: day }, refunds: { $not: { $elemMatch: { on: { $gte: day } } } } }] }, 'stay student').lean()
  const keeps = new Set((await User.distinct('_id', { _id: { $in: closed.map((c) => c.student) }, keepProof: true })).map(String))
  const over = closed.filter((c) => !keeps.has(String(c.student)))
  await removeEverything(files, over.map((c) => c.stay))
  await removeFiles(files, await OwnerFile.find({ case: { $in: over.map((c) => c._id) } }))
  // Results of deleted accounts, once they are too old to count.
  await OldResult.deleteMany({ movedOutOn: { $lt: addMonths(todayInIndia(now()), -RULES.ratingMonths) } })
}

// Everything of these stays, at once: for deleting an account.
export async function removeEverything(files, stays) {
  await removeFiles(files, await Evidence.find({ stay: { $in: stays } }))
  for (const upload of await Upload.find({ stay: { $in: stays } })) await throwAway(files, upload)
}
