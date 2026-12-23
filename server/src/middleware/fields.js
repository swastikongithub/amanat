import { z } from 'zod'
import { isDate } from '../domain/dates.js'
import { notFound } from './errors.js'

export const text = (max) => z.string().trim().min(1).max(max)
export const optionalText = (max) => z.string().trim().max(max).transform((v) => v || undefined).optional()
export const calendarDate = z.string().refine(isDate)

// An address with a broken ID leads nowhere, like any other wrong address.
export const checkId = (req, res, next, id) => next(/^[0-9a-f]{24}$/.test(id) ? undefined : notFound())
