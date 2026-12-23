import { daysBetween, monthsBetween } from './days.js'
import { inr, monthName, showDate, showMonth } from './format.js'
import { ROOM_AREAS, filesDone, photosDone } from './stays.js'

// When nothing was agreed, we use 30 days for both. The server has the same rule.
export const DEFAULT_DAYS = 30

// The 7 moments of a stay: paid, living there, notice, last day, due, late, back.
// `at` is where the stay is now. Each moment has a date, a title, a text and sometimes a button,
// which opens a page (`to`) or a sheet (`sheet`).
export function moments(stay, today, t) {
  const refundDays = stay.refundDays ?? DEFAULT_DAYS
  const noticeDays = stay.noticeDays ?? DEFAULT_DAYS
  const photos = photosDone(stay)
  const missingPhotos = photos < ROOM_AREAS.length
  const since = daysBetween(stay.movedIn, today)
  const thisMonth = today.slice(0, 7)
  const month = monthName(thisMonth)
  const saved = stay.payments
  const unsaved = since < 0 ? [] : monthsBetween(stay.movedIn, today).filter((m) => !saved.some((p) => p.month === m))
  // The first week is for photos. After that, the rent leads.
  const fresh = since < 1 || (since < 7 && missingPhotos && !saved.length)

  const go = (button, to) => ({ button, to })
  const open = (button, sheet) => ({ button, sheet })
  const held = t('deposit.living.held', { count: since })
  const now = !stay.finished ? { title: t('deposit.unfinished'), text: t('deposit.unfinishedText', { n: stay.step }), ...go(t('deposit.carryOn'), '/me/start') }
    : fresh ? {
      title: since === 0 ? t('deposit.paidToday') : since < 0 ? t('deposit.movesIn', { date: showDate(stay.movedIn) }) : held,
      ...(missingPhotos ? { text: t('deposit.needPhotos'), ...go(t('deposit.addPhotos'), '/me/photos') } : { text: t('deposit.completeText'), ...go(t('deposit.seeProof'), '/me/proof') }),
    } : unsaved.includes(thisMonth) ? {
      title: held,
      text: unsaved.length === 1 ? t('deposit.living.one', { month }) : t('deposit.living.many', { count: unsaved.length }),
      ...open(t('deposit.living.save', { month }), 'rent'),
    } : missingPhotos ? { title: held, text: t('deposit.living.photos'), ...go(t('deposit.addPhotos'), '/me/photos') }
      : { title: held, text: t('deposit.living.done', { month }), ...go(t('deposit.living.see'), '/me/rent') }

  const next = (key) => { const [title, text] = t(`deposit.next.${key}`, { returnObjects: true, count: refundDays }); return { title, text } }
  const [paidTitle, paidText] = t('deposit.past.paid', { returnObjects: true })
  const list = [
    { date: showDate(stay.movedIn), title: paidTitle, text: paidText, ...go(t('deposit.seeProof'), '/me/proof') },
    { date: t('deposit.when.month'), ...next('rent'), ...go(t('deposit.living.see'), '/me/rent') },
    { date: t('deposit.when.notice', { count: noticeDays }), ...next('notice') },
    { date: t('deposit.when.last'), ...next('leave') },
    { date: t('deposit.when.due', { count: refundDays }), ...next('due') },
    { date: t('deposit.when.late'), ...next('late') },
    { date: t('deposit.when.back'), ...next('back') },
  ]
  const at = fresh || !stay.finished ? 0 : 1
  list[at] = { date: at === 0 ? t('deposit.today') : t('deposit.living.todayDate', { date: showDate(today) }), ...now }

  const step = (key, options) => t(`deposit.steps.${key}`, options)
  const earlier = saved.filter((p) => p.month !== thisMonth)
  const amounts = new Set(earlier.map((p) => p.total))
  const range = [...earlier].reverse().map((p) => p.month)
  const steps = [
    { when: showDate(stay.movedIn), title: at === 0 ? step('paid', { amount: inr(stay.deposit) }) : step('youPaid', { amount: inr(stay.deposit) }), text: stay.depositHow && step('paidBy', { way: t(`start.ways.${stay.depositHow}`) }), state: 'done' },
    ...(missingPhotos || at === 0 ? [missingPhotos
      ? { when: t('deposit.today'), title: step('photos'), text: step('photosWhy'), state: at === 0 || !unsaved.length ? 'now' : undefined }
      : { when: showDate(stay.movedIn), title: step('photosDone'), text: step('photosCount', { count: photos }), state: 'done' }] : []),
    ...(earlier.length ? [{
      when: range.length === 1 ? showMonth(range[0]) : step('range', { from: monthName(range[0]), to: monthName(range.at(-1)) }),
      title: step('savedMonths', { count: earlier.length }),
      text: amounts.size === 1 ? step('each', { amount: inr(earlier[0].total) }) : step('inAll', { amount: inr(earlier.reduce((sum, p) => sum + p.total, 0)) }),
      state: 'done',
    }] : []),
    at === 0 ? { when: t('deposit.when.month'), title: step('rent'), text: step('rentWhy') }
      : unsaved.includes(thisMonth) ? { when: showMonth(thisMonth), title: step('saveMonth', { month }), text: step('rentWhy'), state: 'now' }
        : { when: showMonth(thisMonth), title: step('monthSaved', { month }), text: inr(saved.find((p) => p.month === thisMonth).total), state: 'done' },
    { when: step('noticeWhen'), title: step('notice'), text: step('noticeWhy') },
    { when: step('dueWhen', { count: refundDays }), title: step('due'), text: step('dueWhy') },
  ]

  const count = (type) => stay.files.filter((f) => f.type === type).length
  const proof = at === 0
    ? [[t('deposit.record'), inr(stay.deposit)], [t('deposit.files'), t('start.ofTwo', { count: filesDone(stay) })], [t('deposit.photos'), t('start.ofFive', { count: photos })]]
    : [
      [t('deposit.proofs.agreement'), t('deposit.proofs.files', { count: count('agreement') })],
      [t('deposit.proofs.receipt'), t('deposit.proofs.files', { count: count('deposit_receipt') })],
      [t('deposit.proofs.rent'), t('deposit.proofs.months', { count: saved.length })],
      [t('deposit.photos'), t('deposit.proofs.photos', { count: count('room_photo') })],
    ]
  return { at, list, steps, proof }
}
