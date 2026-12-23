import mongoose from 'mongoose'
import { HttpError } from '../middleware/errors.js'

// Saves everything inside, or nothing. A unique index decides when two people save the same thing at once.
export const together = (work) => mongoose.connection.transaction(work).catch((err) => {
  if (err.code === 11000) throw new HttpError(409, 'already_listed')
  throw err.name === 'VersionError' ? new HttpError(409, 'changed') : err
})
