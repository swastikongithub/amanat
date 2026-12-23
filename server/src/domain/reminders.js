import { RULES } from '../config/rules.js'
import { addDays, addMonths, addYears } from './dates.js'

export const limitDate = (dueOn) => addYears(dueOn, RULES.complaintYears)

// The emails that one stay needs on one day. The key makes sure that each one is sent once.
export function remindersOn({ stay, wants, today }) {
  if (!stay.finished) return []
  const list = []
  const add = (type, date, about = date) => list.push({ key: `${stay.id}:${type}:${about}`, type, date })
  const soon = (date) => addDays(date, -RULES.remindDaysBefore)
  const month = today.slice(0, 7)

  if (wants.rent && !stay.movedOutOn && today.endsWith(`-${RULES.rentReminderDay}`) && today >= stay.movedIn && !stay.months.includes(month)) add('rent', month)

  if (wants.notice && stay.leaveOn && !stay.movedOutOn) {
    const by = addDays(stay.leaveOn, -(stay.noticeDays ?? RULES.noticeDays))
    if (!stay.noticeOn && today === soon(by)) add('notice_soon', by)
    if (!stay.noticeOn && today === by) add('notice_today', by)
    if (today === soon(stay.leaveOn)) add('last_day', stay.leaveOn)
  }

  if (wants.refund && stay.movedOutOn && stay.open) {
    if (today === soon(stay.dueOn)) add('refund_soon', stay.dueOn)
    if (today === stay.dueOn) add('refund_today', stay.dueOn)
    if (today === addDays(stay.dueOn, 1)) add('refund_late', stay.dueOn, today)
    const limit = limitDate(stay.dueOn)
    if (RULES.limitReminderMonths.some((n) => today === addMonths(limit, -n))) add('limit', limit, today)
  }
  return list
}
