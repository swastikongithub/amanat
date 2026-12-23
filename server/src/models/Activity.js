import mongoose from './mongoose.js'

// Who did what. Written once: nothing in the code changes or removes a line.
const schema = new mongoose.Schema({
  at: { type: Date, required: true, index: -1 },
  who: { type: mongoose.ObjectId, ref: 'User', required: true },
  role: { type: String, required: true },
  action: { type: String, required: true },
  about: String,
  detail: String,
  reason: String,
  // Whose file was opened, so that they can see it.
  student: { type: mongoose.ObjectId, ref: 'User', index: true },
})

export const Activity = mongoose.model('Activity', schema)

export const logActivity = ({ staff, at, session }, line) =>
  Activity.create([{ at, who: staff.user._id, role: staff.role, ...line }], { session })
