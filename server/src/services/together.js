import mongoose from 'mongoose'
import { HttpError } from '../middleware/errors.js'

// Saves everything inside, or nothing. A unique index decides when two people save the same thing at once.
export const together = (work) => mongoose.connection.transaction(work).catch((err) => {
  throw err.code === 11000 ? new HttpError(409, 'already_listed') : err
})
