import { addDays, daysBetween } from './days.js'
import { inr, monthName, showDate } from './format.js'
import { monthsOf } from './months.js'
import { placeOf } from './place.js'
import { ROOM_AREAS, hasPaper, photosDone } from './stays.js'

// When nothing was agreed, we use 30 days for both. The server has the same rule.
export const DEFAULT_DAYS = 30
const REPLY_DAYS = 7
const short = { day: 'numeric', month: 'long' }

// The 7 moments of a stay: paid, living there, notice, last day, due, late, back. `at` is where the stay is now.
// list: each moment has a date and a sentence. now: the large words, the sentence, and the one thing to do, which opens a page (`to`) or
// a sheet (`sheet`). `title` is the shortest way to say how it stands. remind: the days before, if someone wants that email.
export function moments(stay, today, t, remind) {
  const c = stay.case
  const refundDays = stay.refundDays ?? DEFAULT_DAYS
  const noticeDays = stay.noticeDays ?? DEFAULT_DAYS
  const at = placeOf(stay, today)
  const last = c.movedOutOn ?? c.leaveOn
  const due = c.dueOn ?? (last && addDays(last, refundDays))
  const fullLate = c.fullOn ? daysBetween(c.dueOn, c.fullOn) : 0
  const past = (i) => at > i
  const told = c.noticeOn && last ? daysBetween(c.noticeOn, last) : 0
  const say = (key, options) => t(`deposit.${key}`, { returnObjects: true, ...options }).join('. ').replace('?.', '?')

  const now = nowOf({ stay, c, at, today, t })
  const list = [
    { date: showDate(stay.movedIn), text: say('past.paid') },
    { date: t('deposit.when.month'), text: past(1) ? say('past.lived', { count: stay.payments.length }) : say('next.rent') },
    past(2) ? { date: c.noticeOn ? showDate(c.noticeOn) : t('deposit.when.notice', { count: noticeDays }), text: !c.noticeOn ? say('past.noNotice') : told > 0 ? say('past.notice', { count: told }) : say('past.noticeLate') }
      : { date: c.noticeBy ? showDate(c.noticeBy) : t('deposit.when.notice', { count: noticeDays }), text: last ? say('next.notice', { last: showDate(last) }) : say('next.noticeOpen') },
    { date: last ? showDate(last) : t('deposit.when.last'), text: past(3) ? say('past.left', { count: stay.files.filter((f) => f.lastDay).length }) : say('next.leave', { count: refundDays }) },
    { date: due ? showDate(due) : t('deposit.when.due', { count: refundDays }), text: past(4) && !c.owed ? now.text : past(4) ? say('past.due', { count: refundDays }) : say('next.due') },
    { date: due ? t('refund.from', { date: showDate(addDays(due, 1)) }) : t('deposit.when.late'), text: !past(5) ? say('next.late') : !c.owed ? now.text : fullLate > 0 ? say('past.late', { count: fullLate }) : say('past.notLate') },
    { date: t('deposit.when.back'), text: say('next.back') },
  ]
  list[at] = { date: t('deposit.today'), text: now.text }
  return { at, list, now, steps: datesOf({ stay, c, at, today, t, last, due, fullLate, refundDays, noticeDays, remind }), next: at === 5 ? nextOf({ c, today, t }) : [], proof: proofOf({ stay, t }) }
}

function nowOf({ stay, c, at, today, t }) {
  const words = (key, options) => t(`deposit.now.${key}`, options)
  const join = (...parts) => parts.filter(Boolean).join(' ')
  const go = (button, to) => ({ button, to })
  const missingPhotos = photosDone(stay) < ROOM_AREAS.length
  const month = monthName(today.slice(0, 7))
  const everyStep = go(t('deposit.every'), '/me/refund')
  const [amount, owed] = [inr(stay.deposit), inr(c.owed - c.returned)]
  const held = { big: amount, title: words('held') }

  if (at === 0) {
    if (!stay.finished) return { ...held, title: t('deposit.unfinished'), text: join(`${t('deposit.unfinished')}.`, words('stopped', { n: stay.step })), ...go(t('deposit.carryOn'), '/me/start') }
    const since = daysBetween(stay.movedIn, today)
    const first = since === 0 ? words('paidToday') : since < 0 ? words('movesIn', { date: showDate(stay.movedIn, short) }) : `${words('held')}.`
    return { ...held, text: join(first, words(missingPhotos ? 'photos' : 'complete')), ...(missingPhotos ? go(t('deposit.addPhotos'), '/me/photos') : go(t('deposit.seeProof'), '/me/proof')) }
  }
  // The last day they planned has passed, and nothing is saved about it.
  if (at === 1 && c.leaveOn < today) return { ...held, text: join(`${words('held')}.`, words('lastWas', { date: showDate(c.leaveOn, short) })), ...go(t('deposit.living.lastDay'), '/me/last-day') }
  if (at === 1) {
    const months = monthsOf(stay, today)
    const saved = months.filter((m) => m.saved).length
    const thisMonth = months.find((m) => m.month === today.slice(0, 7))
    const earlier = months.filter((m) => !m.saved && m.month < today.slice(0, 7)).length
    const missing = earlier + (thisMonth.saved ? 0 : 1)
    const rent = !saved ? words('noRent') : earlier ? words('missing', { count: saved, left: missing }) : c.leaveOn && saved < months.length ? words('toGo', { count: saved, left: months.length - saved })
      : thisMonth.saved ? words('saved', { count: saved }) : words('next', { count: saved, month })
    const then = !thisMonth.saved ? { button: t('deposit.living.save', { month }), sheet: 'rent' }
      : earlier ? go(t('deposit.living.see'), '/me/rent')
        : c.noticeOn ? go(t('deposit.living.lastDay'), '/me/last-day')
          : missingPhotos ? go(t('deposit.addPhotos'), '/me/photos') : go(t('deposit.living.plan'), '/me/leaving')
    return { ...held, text: join(`${words('held')}.`, rent), ...then }
  }
  if (at < 5) {
    const days = daysBetween(today, c.dueOn)
    const text = join(days ? words('wait', { count: days }) : `${words('dueToday')}.`, c.returned > 0 && words('part', { returned: inr(c.returned) }))
    return { big: owed, title: days ? words('dueOn', { date: showDate(c.dueOn, short) }) : words('dueToday'), text, ...go(t('refund.save'), '/me/refund#came') }
  }
  if (at === 5) {
    const count = daysBetween(c.dueOn, today)
    const asked = c.sent.some((m) => m.type === 'demand')
    return { big: words('days', { count }), title: words('late', { count }), text: c.returned > 0 ? words('latePart', { returned: inr(c.returned), owed }) : words('lateAll', { owed }), ...(asked ? everyStep : { button: t('deposit.ask'), sheet: 'ask' }) }
  }
  if (c.owed === 0) return { ...held, title: t('deposit.left.none'), text: words('none'), ...everyStep }
  return { big: inr(c.returned), title: t('deposit.came'), text: words(c.owed < stay.deposit ? 'backCuts' : 'back'), ...go(t(c.submittedAt ? 'share.see' : 'deposit.tell'), '/me/share') }
}

// Late: the things to do, one after the other. Each one opens its place on the page of the refund. Asking in writing is the main button until it is done.
function nextOf({ c, today, t }) {
  const sent = (type) => c.sent.findLast((m) => m.type === type)
  const [demand, final] = [sent('demand'), sent('final')]
  const from = demand && addDays(demand.on, REPLY_DAYS + 1)
  const on = (m) => t('deposit.sentOn', { date: showDate(m.on, short) })
  return [
    ...(demand ? [{ key: 'ask', title: t('deposit.ask'), text: on(demand), to: '/me/refund' }] : []),
    { key: 'final', title: t('refund.steps.final'), text: final ? on(final) : !from ? t('refund.finalLater') : today >= from ? t('deposit.finalNow') : t('refund.finalOn', { date: showDate(from, short) }), to: '/me/refund' },
    { key: 'came', title: t(c.returned > 0 ? 'deposit.more' : 'refund.came'), text: t('refund.cameText'), to: '/me/refund#came' },
  ]
}

// Your dates: what is done, what is now, and what comes. state: done, now, next or nothing.
function datesOf({ stay, c, at, today, t, last, due, fullLate, refundDays, noticeDays, remind }) {
  const step = (key, options) => t(`deposit.steps.${key}`, options)
  const left = !!c.movedOutOn
  const photos = photosDone(stay)
  const missingPhotos = photos < ROOM_AREAS.length
  const month = monthName(today.slice(0, 7))
  const unsaved = !stay.payments.some((p) => p.month === today.slice(0, 7))
  const [newest] = stay.payments
  const receipt = stay.files.some((f) => f.type === 'deposit_receipt')
  const youPaid = step('youPaid', { amount: inr(stay.deposit) })
  const how = [stay.depositHow && t(`start.ways.${stay.depositHow}`), step(receipt ? 'receipt' : 'noReceipt')]
  const lines = [stay.movedIn > today ? { when: showDate(stay.movedIn), title: step('moveIn'), text: [youPaid, ...how].filter(Boolean).join('. ') }
    : { when: showDate(stay.movedIn), title: youPaid, text: how.filter(Boolean).join('. '), state: 'done' }]
  if (!left && missingPhotos) lines.push({ when: t('deposit.today'), title: step('photos'), text: step('photosWhy'), state: at === 0 ? 'now' : 'next' })
  if (stay.payments.length) {
    lines.push({ when: t('deposit.when.month'), title: step('savedMonths', { count: stay.payments.length }), text: !left && unsaved ? step('isNext', { month }) : step('inMonth', { amount: inr(newest.total), month: monthName(newest.month) }), state: left ? 'done' : 'now' })
  } else if (!left) lines.push({ when: t('deposit.when.month'), title: step('rent'), text: step('rentWhy'), state: at ? 'now' : undefined })
  if (c.noticeOn) lines.push({ when: showDate(c.noticeOn), title: step('gaveNotice'), text: step('gaveNoticeText'), state: 'done' })
  else if (!left) lines.push({ when: c.noticeBy ? step('by', { date: showDate(c.noticeBy, short) }) : step('noticeWhen'), title: step('notice'), text: stay.noticeDays ? step('noticeDays', { count: noticeDays }) : step('noticeWhy') })
  if (left) lines.splice(c.noticeOn > last ? -1 : lines.length, 0, { when: showDate(last), title: step('movedOut'), text: step('movedOutText', { count: stay.files.filter((f) => f.lastDay).length }), state: 'done' })
  else if (last) lines.push({ when: showDate(last), title: step('moveOut'), text: step('moveOutWhy') })

  if (at === 6) {
    if (c.fullOn) lines.push({ when: showDate(c.fullOn), title: step('cameBack'), text: fullLate > 0 ? step('lateBy', { count: fullLate }) : step('onTime'), state: 'done' })
  } else {
    // Only an email that is still to come.
    const reminds = remind && (!due || daysBetween(today, due) > remind)
    const some = c.returned > 0 && step('partReceived', { amount: inr(c.returned) })
    lines.push(at === 5 ? { when: showDate(due), title: step('wasDue'), text: some || step('notReceived'), state: 'late' }
      : { when: due ? showDate(due) : step('dueWhen', { count: refundDays }), title: step('due'), text: some || (reminds ? step('remind', { count: remind }) : step('dueWhy')), state: left ? 'next' : undefined })
  }
  return lines
}

// The three things that prove a deposit. `value` is empty while it is missing, and then `to` is where it can be added.
function proofOf({ stay, t }) {
  const photos = stay.files.filter((f) => f.type === 'room_photo').length
  const saved = t('deposit.proofs.saved')
  return [
    { key: 'agreement', title: t('deposit.proofs.agreement'), value: hasPaper(stay) && saved, to: '/me/proof' },
    { key: 'receipt', title: t('deposit.proofs.receipt'), value: stay.files.some((f) => f.type === 'deposit_receipt') && saved, to: '/me/proof' },
    { key: 'photos', title: t('deposit.photos'), value: photos > 0 && String(photos), to: '/me/photos' },
  ]
}
