import mongoose from './mongoose.js'

// One copy of the database that is really there and can be opened. The copy itself is in the private storage.
const schema = new mongoose.Schema({
  day: { type: String, required: true, unique: true },
  size: { type: Number, required: true },
  records: { type: Number, required: true },
}, { timestamps: true })

export const Backup = mongoose.model('Backup', schema)
