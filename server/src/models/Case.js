import { ROOM_AREAS } from '../config/rules.js'
import { STATES } from '../domain/caseState.js'
import mongoose from './mongoose.js'

const paise = { type: Number, min: 1, validate: Number.isInteger, required: true }
const part = (fields) => new mongoose.Schema(fields, { _id: false })

export const MESSAGE_TYPES = ['notice', 'first_request', 'demand', 'final']
export const LANGUAGES = ['en', 'hi', 'pa']

// What happened to the deposit of one stay. One case for each stay.
const schema = new mongoose.Schema({
  stay: { type: mongoose.ObjectId, ref: 'Stay', required: true, unique: true, immutable: true },
  student: { type: mongoose.ObjectId, ref: 'User', required: true, index: true, immutable: true },
  building: { type: mongoose.ObjectId, ref: 'Building', required: true },
  state: { type: String, enum: STATES, default: 'active', required: true },
  leaveOn: String,
  noticeOn: String,
  movedOutOn: String,
  dueOn: String,
  // What the PG wants to take off. Only the ones that the student accepted lower what is owed.
  cuts: [part({ reason: { type: String, required: true }, amount: paise, response: { type: String, enum: ['accepted', 'refused'] } })],
  // Each photo, first day against last day.
  checks: [part({ area: { type: String, enum: ROOM_AREAS, required: true }, changed: { type: Boolean, required: true }, note: String })],
  refunds: [new mongoose.Schema({ amount: paise, on: { type: String, required: true } })],
  // What the student sent to the PG. `own` means in their own words, which we do not keep.
  sent: [part({ type: { type: String, enum: MESSAGE_TYPES, required: true }, language: { type: String, enum: LANGUAGES }, on: { type: String, required: true }, own: Boolean, version: Number, text: String })],
  // From here on: after the student sent it.
  submittedAt: Date,
  // The stay was logged within 30 days of moving in, so the case was not chosen afterwards.
  tracked: Boolean,
  // `call` is the ID that the page gave to one call, so that a repeat of it is not a second try.
  notices: [part({ how: { type: String, enum: ['phone', 'other'], required: true }, reached: { type: Boolean, required: true }, note: String, on: String, by: { type: mongoose.ObjectId, ref: 'User' }, call: String })],
  notifiedOn: String,
  replyBy: String,
  ownerUnreached: Boolean,
  // Files that a checker would like the owner to see. Nothing is shown before the student agrees.
  shared: [part({ file: { type: mongoose.ObjectId, ref: 'Evidence', required: true }, type: { type: String, required: true }, agreed: Boolean })],
  replies: [part({
    kind: { type: String, enum: ['returned', 'kept', 'will_pay', 'not_here'], required: true }, amount: Number, on: String, text: String,
    file: { type: mongoose.ObjectId, ref: 'OwnerFile' }, by: { type: mongoose.ObjectId, ref: 'User' }, at: Date, appeal: Boolean,
  })],
  appealAt: Date,
  votes: [part({ reviewer: { type: mongoose.ObjectId, ref: 'User', required: true }, decision: { type: String, required: true }, reason: String, at: Date })],
  decision: part({ reason: String }),
  points: Number,
  rulesVersion: String,
  countedAt: Date,
  // Two people who change a case at the same moment: the second one is told to look again.
}, { timestamps: true, optimisticConcurrency: true })

schema.index({ building: 1, state: 1 })
schema.index({ state: 1 })

export const Case = mongoose.model('Case', schema)
