import { RULES } from '../config/rules.js'
import { addDays } from '../domain/dates.js'
import { fillTemplate, usable } from '../domain/messages.js'
import { HttpError } from '../middleware/errors.js'
import { Template } from '../models/Template.js'

const LOCALES = { en: 'en-GB', hi: 'hi-IN-u-nu-latn', pa: 'pa-IN-u-nu-latn' }
const showDate = (date, language) => date && new Date(`${date}T00:00:00Z`).toLocaleDateString(LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const inr = (paise) => (paise == null ? undefined : `₹${(paise / 100).toLocaleString('en-IN')}`)

// When each message makes sense. The answer is the day it opens, or false when it does not fit now.
function opensOn(type, c) {
  if (type === 'notice') return !c.movedOutOn && (c.leaveOn ? '0000' : false)
  if (!c.movedOutOn || c.returned >= c.owed) return false
  if (type === 'first_request') return c.movedOutOn
  if (type === 'demand') return addDays(c.dueOn, 1)
  const asked = c.sent.findLast((m) => m.type === 'demand')
  return asked ? addDays(asked.on, RULES.replyDays + 1) : false
}

// The words of a message with this student's facts, or only the facts while no lawyer has approved the words.
export async function messageFor({ type, language, stay, pgName, c, today }) {
  const opens = opensOn(type, c)
  if (!opens || opens > today) throw new HttpError(409, 'not_yet', { opensOn: opens && opens > today ? opens : undefined })
  const day = (date) => showDate(date, language)
  const facts = {
    pg: pgName, deposit: inr(stay.deposit), owed: inr(c.movedOutOn ? c.owed - c.returned : stay.deposit), moved_in: day(stay.movedIn), last_day: day(c.movedOutOn ?? c.leaveOn),
    due: day(c.dueOn ?? (c.leaveOn && addDays(c.leaveOn, stay.refundDays ?? RULES.refundDays))), reply_by: day(addDays(today, RULES.replyDays)),
    notice_days: String(stay.noticeDays ?? RULES.noticeDays),
  }
  // Only what fits this message. `reply_by` and `owed` mean nothing before moving out.
  const useful = Object.fromEntries(Object.entries(facts).filter(([key]) => (type === 'notice' ? !['owed', 'reply_by'].includes(key) : key !== 'notice_days')))
  const templates = await Template.find({ type }).lean()
  const inLanguage = (l) => usable(templates.filter((x) => x.language === l))
  const approved = inLanguage(language)
  const common = { facts: useful, languages: Object.keys(LOCALES).filter(inLanguage) }
  if (!approved) return { status: 'awaiting_review', ...common }
  return { status: 'approved', ...common, version: approved.version, text: fillTemplate(approved.text, facts) }
}
