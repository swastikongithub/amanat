import { todayInIndia } from '../domain/dates.js'
import { compareWithList } from '../domain/duplicates.js'
import { readPgCsv } from '../domain/pgCsv.js'
import { HttpError } from '../middleware/errors.js'
import { logActivity } from '../models/Activity.js'
import { Building } from '../models/Building.js'
import { findOrAddOperator } from '../models/Operator.js'
import { together } from './together.js'

const brief = ({ name, area, address }) => ({ name, area, address })

export async function importPgs({ csv, confirm, staff, now }) {
  const { rows, errors } = readPgCsv(csv, { today: todayInIndia(now()) })
  if (errors.length) throw new HttpError(422, 'csv_invalid', { rows: errors })

  const list = await Building.find({}, 'name earlierNames area address phone').lean()
  const similar = []
  for (const { row, building } of rows) {
    const match = compareWithList(building, list)
    if (match.same) errors.push({ row, field: 'name', problem: 'already_listed', value: building.name })
    else if (match.similar.length) similar.push({ row, name: building.name, like: match.similar.slice(0, 3).map(brief) })
    list.push(building)
  }
  if (errors.length) throw new HttpError(422, 'csv_invalid', { rows: errors })
  if (similar.length && !confirm) throw new HttpError(409, 'csv_similar', { rows: similar })

  // All rows or none: if one save fails, the database undoes the others.
  await together(async (session) => {
    const docs = []
    for (const { operator, source, building } of rows) {
      const owner = await findOrAddOperator(operator, { session })
      docs.push(new Building().setDetails({ ...building, ...(owner && { operator: owner._id }) }, source))
    }
    await Building.insertMany(docs, { session })
    await logActivity({ staff, at: now(), session }, { action: 'imported', detail: String(rows.length) })
  })
  return rows.length
}
