import { addDays, daysBetween, monthsBetween } from './days.js'
import { inr, monthName, showDate, showMonth } from './format.js'
import { placeOf } from './place.js'
import { ROOM_AREAS, filesDone, photosDone } from './stays.js'

// When nothing was agreed, we use 30 days for both. The server has the same rule.
export const DEFAULT_DAYS = 30

// The 7 moments of a stay: paid, living there, notice, last day, due, late, back.
// `at` is where the stay is now. Each moment has a date, a title, a text and sometimes a button,
// which opens a page (`to`) or a sheet (`sheet`).
export function moments(stay, today, t) {
  const c = stay.case
  const refundDays = stay.refundDays ?? DEFAULT_DAYS
  const noticeDays = stay.noticeDays ?? DEFAULT_DAYS
  const photos = photosDone(stay)
  const missingPhotos = photos < ROOM_AREAS.length
  const lastPhotos = stay.files.filter((f) => f.lastDay).length
  const since = daysBetween(stay.movedIn, today)
  const thisMonth = today.slice(0, 7)
  const month = monthName(thisMonth)
  const saved = stay.payments
  const left = !!c.movedOutOn
  const unsaved = since < 0 || left ? [] : monthsBetween(stay.movedIn, today).filter((m) => !saved.some((p) => p.month === m))
  const late = left ? daysBetween(c.dueOn, today) : 0
  const at = placeOf(stay, today)

  const go = (button, to) => ({ button, to })
  const open = (button, sheet) => ({ button, sheet })
  const pair = (key, options) => { const [title, text] = t(`deposit.${key}`, { returnObjects: true, ...options }); return { title, text } }
  const held = t('deposit.living.held', { count: since })
  const everyStep = go(t('deposit.left.every'), '/me/refund')
  const asked = c.sent.findLast((m) => m.type === 'demand')
  const fullLate = c.fullOn ? daysBetween(c.dueOn, c.fullOn) : 0
  const part = c.returned > 0 && t('deposit.left.partText', { returned: inr(c.returned), owed: inr(c.owed - c.returned) })

  const nowTexts = {
    0: () => (!stay.finished ? { title: t('deposit.unfinished'), text: t('deposit.unfinishedText', { n: stay.step }), ...go(t('deposit.carryOn'), '/me/start') } : {
      title: since === 0 ? t('deposit.paidToday') : since < 0 ? t('deposit.movesIn', { date: showDate(stay.movedIn) }) : held,
      ...(missingPhotos ? { text: t('deposit.needPhotos'), ...go(t('deposit.addPhotos'), '/me/photos') } : { text: t('deposit.completeText'), ...go(t('deposit.seeProof'), '/me/proof') }),
    }),
    1: () => ({ title: held, ...(unsaved.includes(thisMonth) ? {
      text: unsaved.length === 1 ? t('deposit.living.one', { month }) : t('deposit.living.many', { count: unsaved.length }),
      ...open(t('deposit.living.save', { month }), 'rent'),
    } : c.noticeOn ? { text: c.leaveOn ? t('deposit.living.notice', { date: showDate(c.leaveOn) }) : t('deposit.living.done', { month }), ...go(t('deposit.living.lastDay'), '/me/last-day') }
      : missingPhotos ? { text: t('deposit.living.photos'), ...go(t('deposit.addPhotos'), '/me/photos') }
        : { text: c.leaveOn ? t('deposit.living.planned', { month, date: showDate(c.noticeBy) }) : t('deposit.living.done', { month }), ...go(t('deposit.living.plan'), '/me/leaving') }) }),
    3: () => ({ title: t('deposit.left.wait'), text: part || t('deposit.left.waitText', { date: showDate(c.dueOn) }), ...go(t('deposit.left.came'), '/me/refund#came') }),
    4: () => ({ title: t('deposit.left.today'), text: part || t('deposit.left.todayText'), ...go(t('deposit.left.came'), '/me/refund#came') }),
    5: () => ({
      title: t('deposit.left.late', { count: late }),
      text: part || (asked ? t('deposit.left.askedText', { date: showDate(asked.on), until: showDate(addDays(asked.on, 7)) }) : t('deposit.left.lateText')),
      ...(asked ? everyStep : { ...open(t('deposit.left.open'), 'ask'), more: everyStep }),
    }),
    6: () => (c.owed === 0 ? { title: t('deposit.left.none'), text: t('deposit.left.noneText'), ...everyStep }
      : { title: t('deposit.left.back'), text: c.onTime ? t('deposit.left.backOnTime', { name: stay.pg.name }) : t('deposit.left.backLate', { name: stay.pg.name, count: fullLate }), ...go(t(c.submittedAt ? 'share.see' : 'share.add'), '/me/share'), more: everyStep }),
  }

  const last = c.movedOutOn ?? c.leaveOn
  const due = c.dueOn ?? (last && addDays(last, refundDays))
  const past = (i) => at > i
  const seeRent = go(t('deposit.past.seeRent'), '/me/rent')
  const list = [
    { date: showDate(stay.movedIn), ...pair('past.paid'), ...go(t('deposit.seeProof'), '/me/proof') },
    { date: t('deposit.when.month'), ...(past(1) ? pair('past.lived', { count: saved.length }) : pair('next.rent')), ...seeRent },
    past(2) ? { date: showDate(c.noticeOn ?? stay.movedIn), ...(c.noticeOn ? pair('past.notice', { count: daysBetween(c.noticeOn, c.movedOutOn) }) : { ...pair('past.noNotice'), date: t('deposit.when.notice', { count: noticeDays }) }), ...go(t('deposit.past.seeNotice'), '/me/leaving') }
      : { date: c.noticeBy ? showDate(c.noticeBy) : t('deposit.when.notice', { count: noticeDays }), ...(last ? pair('next.notice', { last: showDate(last) }) : pair('next.noticeOpen')), ...go(t('deposit.next.prepare'), '/me/leaving') },
    { date: last ? showDate(last) : t('deposit.when.last'), ...(past(3) ? { ...pair('past.left', { count: lastPhotos }), ...go(t('deposit.past.seePhotos'), '/me/photos') } : { ...pair('next.leave', { count: refundDays }), ...go(t('deposit.next.seeLast'), '/me/last-day') }) },
    { date: due ? showDate(due) : t('deposit.when.due', { count: refundDays }), ...(past(4) ? { ...pair('past.due', { count: refundDays }), ...go(t('deposit.past.seeSteps'), '/me/refund') } : pair('next.due')) },
    { date: due ? t('refund.from', { date: showDate(addDays(due, 1)) }) : t('deposit.when.late'), ...(past(5) ? { ...(fullLate > 0 ? pair('past.late', { count: fullLate }) : pair('past.notLate')), ...go(t('deposit.past.seeSteps'), '/me/refund') } : pair('next.late')) },
    { date: t('deposit.when.back'), ...pair('next.back') },
  ]
  const showToday = [1, 4, 5].includes(at)
  const nowDate = at === 0 ? t('deposit.today') : at === 3 ? showDate(c.movedOutOn) : c.fullOn ? showDate(c.fullOn) : showDate(today)
  list[at] = { date: showToday ? t('deposit.living.todayDate', { date: showDate(today) }) : nowDate, ...nowTexts[at]() }

  return { at, list, steps: dates({ stay, c, at, t, today, photos, missingPhotos, lastPhotos, unsaved, last, due, fullLate, refundDays }), proof: proofOf({ stay, at, t, photos }) }
}

// The full list of dates under the line.
function dates({ stay, c, at, t, today, photos, missingPhotos, lastPhotos, unsaved, last, due, fullLate, refundDays }) {
  const step = (key, options) => t(`deposit.steps.${key}`, options)
  const thisMonth = today.slice(0, 7)
  const month = monthName(thisMonth)
  const left = !!c.movedOutOn
  const earlier = left ? stay.payments : stay.payments.filter((p) => p.month !== thisMonth)
  const amounts = new Set(earlier.map((p) => p.total))
  const range = [...earlier].reverse().map((p) => p.month)
  const lines = [{
    when: showDate(stay.movedIn), title: step(at === 0 ? 'paid' : 'youPaid', { amount: inr(stay.deposit) }),
    text: stay.depositHow && step('paidBy', { way: t(`start.ways.${stay.depositHow}`) }), state: 'done',
  }]
  if (!left && (missingPhotos || at === 0)) {
    lines.push(missingPhotos ? { when: t('deposit.today'), title: step('photos'), text: step('photosWhy'), state: at === 0 || !unsaved.length ? 'now' : undefined }
      : { when: showDate(stay.movedIn), title: step('photosDone'), text: step('photosCount', { count: photos }), state: 'done' })
  }
  if (earlier.length) {
    lines.push({
      when: range.length === 1 ? showMonth(range[0]) : step('range', { from: monthName(range[0]), to: monthName(range.at(-1)) }),
      title: step('savedMonths', { count: earlier.length }),
      text: amounts.size === 1 ? step('each', { amount: inr(earlier[0].total) }) : step('inAll', { amount: inr(earlier.reduce((sum, p) => sum + p.total, 0)) }),
      state: 'done',
    })
  }
  if (!left) {
    const paid = stay.payments.find((p) => p.month === thisMonth)
    lines.push(at === 0 ? { when: t('deposit.when.month'), title: step('rent'), text: step('rentWhy') }
      : paid ? { when: showMonth(thisMonth), title: step('monthSaved', { month }), text: inr(paid.total), state: 'done' }
        : { when: showMonth(thisMonth), title: step('saveMonth', { month }), text: step('rentWhy'), state: 'now' })
  }
  if (c.noticeOn) lines.push({ when: showDate(c.noticeOn), title: step('gaveNotice'), text: step('gaveNoticeText'), state: 'done' })
  else if (!left) lines.push(last ? { when: showDate(c.noticeBy), title: step('lastNotice'), text: step('lastNoticeWhy', { date: showDate(last) }) } : { when: step('noticeWhen'), title: step('notice'), text: step('noticeWhy') })
  if (left) lines.push({ when: showDate(last), title: step('movedOut'), text: lastPhotos ? step('movedOutText', { count: lastPhotos }) : undefined, state: 'done' })
  else if (last) lines.push({ when: showDate(last), title: step('moveOut'), text: step('moveOutWhy') })

  if (at === 6 && c.fullOn) lines.push({ when: showDate(c.fullOn), title: step('cameBack'), text: c.onTime ? step('onTime') : step('lateBy', { count: fullLate }), state: 'done' })
  else if (at === 5) lines.push({ when: showDate(due), title: step('wasDue'), text: c.returned ? step('partReceived', { amount: inr(c.returned) }) : step('notReceived'), state: 'late' })
  else if (at !== 6) lines.push({ when: due ? showDate(due) : step('dueWhen', { count: refundDays }), title: step('due'), text: c.returned ? step('partReceived', { amount: inr(c.returned) }) : step('dueWhy'), state: left ? 'next' : undefined })
  return lines
}

function proofOf({ stay, at, t, photos }) {
  if (at === 0) return [[t('deposit.record'), inr(stay.deposit)], [t('deposit.files'), t('start.ofTwo', { count: filesDone(stay) })], [t('deposit.photos'), t('start.ofFive', { count: photos })]]
  const count = (type) => stay.files.filter((f) => f.type === type).length
  return [
    [t('deposit.proofs.agreement'), t('deposit.proofs.files', { count: count('agreement') })],
    [t('deposit.proofs.receipt'), t('deposit.proofs.files', { count: count('deposit_receipt') })],
    [t('deposit.proofs.rent'), t('deposit.proofs.months', { count: stay.payments.length })],
    [t('deposit.photos'), t('deposit.proofs.photos', { count: count('room_photo') })],
  ]
}
