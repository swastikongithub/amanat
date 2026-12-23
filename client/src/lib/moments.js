import { daysBetween } from './days.js'
import { inr, showDate } from './format.js'
import { filesDone, photosDone } from './stays.js'

// When nothing was agreed, we use 30 days for both. The server has the same rule.
export const DEFAULT_DAYS = 30

// The 7 moments of a stay: paid, living there, notice, last day, due, late, back.
// `at` is where the stay is now. Each moment has a date, a title, a text and sometimes a button.
export function moments(stay, today, t) {
  const refundDays = stay.refundDays ?? DEFAULT_DAYS
  const noticeDays = stay.noticeDays ?? DEFAULT_DAYS
  const photos = photosDone(stay)
  const since = daysBetween(stay.movedIn, today)
  const title = since === 0 ? t('deposit.paidToday') : since < 0 ? t('deposit.movesIn', { date: showDate(stay.movedIn) }) : t('deposit.paidDays', { count: since })

  const now = !stay.finished ? [t('deposit.unfinished'), t('deposit.unfinishedText', { n: stay.step }), t('deposit.carryOn'), '/me/start']
    : photos < 5 ? [title, t('deposit.needPhotos'), t('deposit.addPhotos'), '/me/photos']
      : [t('deposit.complete'), t('deposit.completeText'), t('deposit.seeProof'), '/me/proof']

  const next = (key) => t(`deposit.next.${key}`, { returnObjects: true, count: refundDays })
  const list = [
    [t('deposit.today'), ...now],
    [t('deposit.when.month'), ...next('rent')],
    [t('deposit.when.notice', { count: noticeDays }), ...next('notice')],
    [t('deposit.when.last'), ...next('leave')],
    [t('deposit.when.due', { count: refundDays }), ...next('due')],
    [t('deposit.when.late'), ...next('late')],
    [t('deposit.when.back'), ...next('back')],
  ].map(([date, heading, text, button, to]) => ({ date, title: heading, text, button, to }))

  const step = (key) => t(`deposit.steps.${key}`)
  const steps = [
    { when: showDate(stay.movedIn), title: t('deposit.steps.paid', { amount: inr(stay.deposit) }), text: stay.depositHow && t('deposit.steps.paidBy', { way: t(`start.ways.${stay.depositHow}`) }), state: 'done' },
    photos < 5 ? { when: t('deposit.today'), title: step('photos'), text: step('photosWhy'), state: 'now' }
      : { when: t('deposit.today'), title: step('photosDone'), text: t('deposit.steps.photosCount', { count: photos }), state: 'done' },
    { when: t('deposit.when.month'), title: step('rent'), text: step('rentWhy') },
    { when: step('noticeWhen'), title: step('notice'), text: step('noticeWhy') },
    { when: t('deposit.steps.dueWhen', { count: refundDays }), title: step('due'), text: step('dueWhy') },
  ]
  const proof = [[t('deposit.record'), inr(stay.deposit)], [t('deposit.files'), t('start.ofTwo', { count: filesDone(stay) })], [t('deposit.photos'), t('start.ofFive', { count: photos })]]
  return { at: 0, list, steps, proof }
}
