import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api.js'
import { inr } from './format.js'
import { MOST_PANES } from './light.js'
import { savedList } from './pgList.js'
import { casesOf } from './pgScene.js'

const named = (id) => (pg) => pg.id === id

// What a list of this visit already says about a PG.
const fromLists = (client, id) => client.getQueriesData({ queryKey: ['pgs'] }).flatMap(([, list]) => list?.pgs ?? []).find(named(id))

// One PG. known: what can be shown at once. whole: everything has arrived, not only what a list says. It stays when a later refresh fails.
// Without internet, the last list that this browser saved is better than nothing. Then savedAt says how old it is.
export function usePg(id) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['pg', id],
    queryFn: () => api(`/pgs/${id}`),
    placeholderData: () => { const pg = fromLists(client, id); return pg && { pg } },
  })
  // After the first try that fails, not after the last one.
  const offline = query.failureReason?.status === 0
  const now = query.data?.pg ?? (query.failureReason ? fromLists(client, id) : undefined)
  const list = savedList.get()
  const old = !now && offline ? list?.pgs.find(named(id)) : undefined
  return { ...query, known: now ?? old, savedAt: old && list.at, whole: !!query.data && !query.isPlaceholderData }
}

// What came back to one student: "₹14,000 back after 20 days".
function backOf(t, { kind, paid, back, days }) {
  const money = { paid: inr(paid), back: inr(back) }
  if (kind === 'none') return t('pg.case.none', money)
  if (days == null) return t('pg.case.part', money)
  return days > 0 ? t('pg.case.all', { ...money, count: days }) : t('pg.case.atOnce', money)
}

// Every deposit as one row with its light. null below 5 cases: single students are not public yet.
export const rowsOf = (t, record) => casesOf(record)?.map((one) => ({
  kind: one.kind,
  fill: one.kind === 'part' ? one.back / one.paid : one.kind === 'none' ? 0 : 1,
  title: backOf(t, one),
  // Where the first line names the sum already, it is not said twice.
  text: t(one.days == null ? 'pg.case.leftIn' : 'pg.case.paidLeft', { paid: inr(one.paid), year: one.year }),
})) ?? null

// What a pane says when it is touched, in two short lines. With more students than panes, a pane stands for its whole kind.
export function sayPanes(t, record, panes) {
  const cases = casesOf(record)
  if (!cases) return null
  if (record.cases <= MOST_PANES) return (i) => [backOf(t, cases[i]), t('pg.case.left', { year: cases[i].year })]
  return (i) => [t(`pg.many.${panes[i].kind}`, { count: record[panes[i].kind], all: record.cases }), t('find.lightShare', { count: record.cases })]
}

const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner']
// "Breakfast and dinner" as "Two meals" and "breakfast, dinner". Any other word may change what is meant, so then the text stays as it is.
export function mealsOf(t, text) {
  const named = text.toLowerCase().split(/\s*(?:,|&|\+|\band\b)\s*/).filter(Boolean)
  if (new Set(named).size < named.length || !named.every((meal) => MEALS.includes(meal))) return [t('facts.meals'), text]
  return [t(`pg.meals.${named.length}`), named.join(', ')]
}

const LONGEST_VALUE = 12 // letters. Longer answers stand in the list of all facts, where they have room
const LONGEST_NOTE = 24

// The four facts that a PG without records shows on a phone: [key, value, what it means]. Something that nobody knows is left out.
export function quickFactsOf(t, { walkMinutes, gateCloses, type, area, deposit, facts }) {
  const rooms = facts?.rooms?.length <= LONGEST_NOTE ? facts.rooms : facts && t('pg.inArea', { area })
  return [
    walkMinutes != null && ['walk', t('find.minutes', { count: walkMinutes }), t('pg.walk')],
    gateCloses?.length <= LONGEST_VALUE && ['gate', gateCloses, t('find.gate')],
    ...(type ? [['who', t(`type.${type}`), rooms]] : [['area', area, t('pg.nearLpu')], ['who', t('pg.whoFor'), t('pg.askThem')]]),
    facts?.meals && ['meals', ...mealsOf(t, facts.meals)],
    deposit && ['deposit', inr(deposit), t('pg.deposit')],
  ].filter(Boolean).slice(0, 4)
}

const FACTS = ['gateCloses', 'meals', 'rooms', 'wifi', 'powerBackup', 'visitors']

// Everything we know about a PG: [key, name, value]. null is what nobody has told us yet.
export const rulesOf = (t, { facts, address, operator, earlierNames }) => [
  ...(address ? [['address', t('pg.address'), address]] : []),
  ...FACTS.map((key) => [key, t(`facts.${key}`), facts[key] ?? null]),
  ...(operator ? [['runBy', t('pg.runBy'), operator.name]] : []),
  ['photos', t('pg.photos'), t('pg.noPhotos')],
  ...(earlierNames.length ? [['earlier', t('pg.earlier'), earlierNames.join(', ')]] : []),
]
