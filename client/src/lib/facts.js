import { costOf } from './find.js'
import { inr, showDay, showTime } from './format.js'

const LONGEST_TIME = 12 // letters. A longer answer than "10:30 pm" stands on the PG's page, where it has room

// Can this PG show lights? Without at least 3 cases, or with ratings switched off, the server sends no counts.
export const hasLights = (pg) => !!pg.record?.cases

// "9 of 12 got all of it back", "No records yet" or "Not enough records yet".
export const answerOf = (t, { record }) => (record?.cases ? t('find.back', { full: record.full, count: record.cases }) : t(record?.tier === 'few' ? 'find.few' : 'find.noRecords'))

// "7 on time, 2 late, 1 in part, 2 nothing": the lights in words, from left to right.
export const countsOf = (t, record) => ['onTime', 'late', 'part', 'none'].filter((kind) => record[kind]).map((kind) => t(`record.count.${kind}`, { count: record[kind] })).join(', ')

// "May be closed" or "Details not checked", or nothing for a PG that was checked.
export const statusOf = (t, { status }) => (status === 'confirmed' ? undefined : t(`find.${status}`))

// "Ask if it is for boys or girls", or nothing where we know it.
export const askOf = (t, { type }) => (type ? undefined : t('find.askWho'))

// Who it is for and where: "Boys, Law Gate". walk: a few words more, where there is room for them.
export const aboutOf = (t, pg, walk) => [[pg.type && t(`type.${pg.type}`), pg.area, walk].filter(Boolean).join(', '), askOf(t, pg)].filter(Boolean).join('. ')

// The two lines of a card on a phone: how many got it back, then cost and walk. What nobody knows is said, not left out.
// mixed: other PGs of the list show what students really paid, so an advertised rent has to say that it is one.
export function cardWords(t, pg, mixed) {
  const cost = costOf(pg)
  const walk = pg.walkMinutes
  const about = cost == null && walk == null ? (pg.type ? t('find.card.neither') : pg.area) : [
    cost == null ? t('find.card.noCost') : t(mixed && !pg.cost ? 'find.card.advertised' : 'find.card.cost', { amount: inr(cost) }),
    walk == null ? t('find.card.noWalk') : t('find.card.walk', { count: walk }),
  ].join(', ')
  return [answerOf(t, pg), [statusOf(t, pg), about, askOf(t, pg)].filter(Boolean).join('. ')]
}

// From when a saved list is: a time if that was today, otherwise the day. offline: whose fault it is that there is no newer one.
export const savedWords = (t, at, offline, now = Date.now()) => t(offline ? 'find.offline' : 'find.older', { date: showDay(at) === showDay(now) ? showTime(at) : showDay(at, { day: 'numeric', month: 'long' }) })

// The large facts beside the name: [key, value, what it means]. One that nobody knows is left out.
export function factsOf(t, pg) {
  const cost = costOf(pg)
  return [
    hasLights(pg) ? ['answer', t('find.of', { full: pg.record.full, count: pg.record.cases }), t('find.gotBack')]
      : pg.gateCloses && pg.gateCloses.length <= LONGEST_TIME && ['gate', pg.gateCloses, t('find.gate')],
    cost && ['cost', inr(cost), t(pg.cost ? 'find.reallyPaid' : 'find.advertised')],
    pg.walkMinutes != null && ['walk', t('find.minutes', { count: pg.walkMinutes }), t('find.toLpu')],
  ].filter(Boolean)
}

// The facts on a PG's own page, in the same order for every PG. short: the words for a phone. gate: without lights there is room for the gate too.
export function pageFactsOf(t, pg, { short, gate }) {
  const cost = costOf(pg)
  return [
    cost && ['cost', inr(cost), t(pg.cost ? 'find.reallyPaid' : 'find.advertised')],
    pg.deposit && ['deposit', inr(pg.deposit), t('pg.deposit')],
    pg.walkMinutes != null && ['walk', t(short ? 'find.min' : 'find.minutes', { count: pg.walkMinutes }), t(short ? 'find.onFoot' : 'find.toLpu')],
    gate && !hasLights(pg) && pg.gateCloses && pg.gateCloses.length <= LONGEST_TIME && ['gate', pg.gateCloses, t('find.gate')],
  ].filter(Boolean)
}

// One PG in one sentence, for screen readers.
export const sentenceOf = (t, pg) => [pg.name, statusOf(t, pg), askOf(t, pg), !hasLights(pg) && answerOf(t, pg), ...factsOf(t, pg).map(([, value, meaning]) => `${value} ${meaning}`)].filter(Boolean).join('. ')
