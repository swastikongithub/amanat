import { best } from './best.js'
import { inr } from './format.js'

// The rows of Compare: { key, name, cells: [{ text, note, best }], same }. `pgs` in the order of the columns, undefined for one that is no longer there.
// note: the word for the best value, and what a reader has to know about the number. same: all PGs have the same, so the row can fold away.
export function compareRows(t, pgs) {
  const here = pgs.filter(Boolean)
  if (!here.length) return []
  const names = t('facts', { returnObjects: true })
  const unknown = t('common.notKnown')
  const all = (has) => here.every(has)
  const any = (has) => here.some(has)

  // What students really paid and what an owner advertises are not the same thing, so neither of them is the lowest of both.
  const [paid, advertised] = [all((p) => p.cost || !p.rent) && any((p) => p.cost), !any((p) => p.cost)]
  const mixed = !paid && !advertised
  const fact = (key) => ({ key, name: names[key], show: (p) => p.facts[key] ?? unknown })
  const rows = [
    {
      key: 'cost', name: t(paid ? 'compare.paid' : advertised ? 'compare.advertised' : 'compare.month'),
      show: (p) => (p.cost || p.rent ? inr(p.cost?.total ?? p.rent) : unknown),
      note: (p) => mixed && (p.cost ? t('compare.isPaid') : p.rent && t('compare.isAdvertised')),
      number: (p) => (mixed ? undefined : p.cost?.total ?? p.rent), word: 'lowest',
    },
    any((p) => p.record?.wait != null) && { key: 'wait', name: t('find.wait'), show: (p) => (p.record?.wait == null ? unknown : t('find.days', { count: p.record.wait })), number: (p) => p.record?.wait, word: 'fastest' },
    { key: 'deposit', name: t('compare.deposit'), show: (p) => (p.deposit ? inr(p.deposit) : unknown), number: (p) => p.deposit, word: 'lowest' },
    { key: 'walk', name: t('compare.walk'), show: (p) => (p.walkMinutes == null ? unknown : t('find.min', { count: p.walkMinutes })), number: (p) => p.walkMinutes, word: 'nearest' },
    any((p) => p.record?.rating != null) && {
      key: 'rating', name: t('find.deposit'),
      show: (p) => p.record?.rating?.toFixed(1) ?? t(p.record?.cases ? 'find.tooFew' : p.record?.tier === 'few' ? 'find.few' : 'find.noRecords'),
      note: (p) => p.record?.rating != null && p.record.tier === 'early' && t('compare.early'),
      number: (p) => p.record?.rating, word: 'best', more: true,
    },
    any((p) => p.reviews?.count) && {
      key: 'reviews', name: t('find.reviews'),
      show: (p) => p.reviews?.score?.toFixed(1) ?? t(p.reviews?.count ? 'find.noScore' : 'find.noReviews'),
      note: (p) => p.reviews?.score && t('compare.reviews', { count: p.reviews.count }),
      number: (p) => p.reviews?.score, word: 'best', more: true,
    },
    ...['gateCloses', 'meals', 'rooms', 'wifi', 'powerBackup', 'visitors'].map(fact),
  ].filter(Boolean)

  return rows.map(({ key, name, show, note, number, word, more }) => {
    const first = number ? best(pgs.map((p) => p && number(p)), { lowest: !more }) : -1
    const cells = pgs.map((p, i) => (p ? { text: show(p), note: [i === first && t(`compare.${word}`), note?.(p)].filter(Boolean).join(', '), best: i === first } : { text: '', note: '' }))
    return { key, name, cells, same: pgs.length > 1 && pgs.every(Boolean) && cells.every((cell) => cell.text === cells[0].text && cell.note === cells[0].note) }
  })
}

// True when there is not one fact to compare. Then the rows are a list of what to ask.
export const knowNothing = (t, rows) => rows.length > 0 && rows.every(({ cells }) => cells.every(({ text }) => text === t('common.notKnown')))

// Where everything stands on the sky of Compare. All sizes are css pixels, the numbers come from design/light/compare-computer.
// The columns are the same as in the table below, see .compare-grid in find.css: 27.4% for the names of the rows, and 20 between two columns.
const INNER = 1440
const LABELS = 0.274
const [GAP, GAP_PHONE] = [20, 16]
export function columnsOf({ width, side, columns, phone, start = phone ? 0 : LABELS }) {
  const page = Math.min(width, INNER)
  const [from, inner, gap] = [(width - page) / 2 + side, page - 2 * side, phone ? GAP_PHONE : GAP]
  const names = start && inner * start + gap
  const one = (inner - names - gap * (columns - 1)) / columns
  return Array.from({ length: columns }, (_, i) => ({ left: from + names + i * (one + gap), width: one }))
}

// start: 0 when no names stand beside the columns. top: where the title ends. under: the height of the names in the water, with the space below them. counts: how many panes each PG has, 0 for one clear sheet.
const PANE = 16
const BETWEEN = 5
const LEAST_TALL = 120
export function compareScene({ height, top, under, counts, ...room }) {
  const ground = Math.round(Math.min(height * 0.8, height - under - (room.phone ? 20 : 24)))
  const tall = Math.round(Math.max(LEAST_TALL, Math.min(height * 0.4226, ground - top - 32)))
  const places = columnsOf(room).slice(0, counts.length).map((column, i) => {
    const own = counts[i] ? counts[i] * (PANE + BETWEEN) - BETWEEN : Math.min(column.width * 0.7, tall * 1.13)
    return { left: column.left, width: Math.min(column.width, own), ground, tall, most: PANE, gap: BETWEEN / PANE }
  })
  return { ground, places }
}
