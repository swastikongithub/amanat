import { inr } from './format.js'

// What Find a PG works out by itself. The rules for area, type and cost are the same as on the server, in routes/pgs.js.
export const AREAS = ['Law Gate', 'Green Valley']
export const WHO = ['boys', 'girls']
export const NO_FILTERS = { q: '', area: '', who: '', max: '' }

// What a month costs, in paise: what students really paid, or else the advertised rent.
export const costOf = (pg) => pg.cost?.total ?? pg.rent

const RULES = {
  area: (pg, area) => pg.area === area,
  // Without a type, nobody knows yet who it is for: it may fit, and its words say that one has to ask.
  who: (pg, who) => !pg.type || pg.type === who || pg.type === 'co-living',
  max: (pg, max) => costOf(pg) <= max * 100,
}
export const fits = (pg, filters) => Object.entries(RULES).every(([key, rule]) => !filters[key] || rule(pg, filters[key]))

// The server also looks through earlier names. Until it has answered, the name and the area are enough.
const words = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
const named = (pg, q) => { const all = words(`${pg.name} ${pg.area}`); return words(q).split(' ').every((word) => all.includes(word)) }

// The same answer as from the server, worked out from the whole list, so that a choice shows its result at once, also without internet.
export function narrow(list, filters) {
  const pgs = list.pgs.filter((pg) => fits(pg, filters) && named(pg, filters.q))
  return { ...list, pgs, total: pgs.length }
}

// The orders of the server: lowest first, unknown last, then by name.
const TIERS = { stars: 0, early: 0, counts: 1, few: 2, none: 3 }
const ORDERS = {
  deposit: ({ record: { tier, rating, full, cases } }) => TIERS[tier] * 10 - (rating ?? (cases ? full / cases : 0)),
  cost: costOf,
  walk: (pg) => pg.walkMinutes,
  reviews: (pg) => (pg.reviews.score ? -pg.reviews.score : undefined),
}
// Without ratings, nobody can ask for these.
const WITH_RATINGS = ['deposit', 'reviews']
export const usualOrder = (ratings) => (ratings ? 'deposit' : 'walk')
export const ordersOf = (ratings) => (ratings ? ['deposit', 'walk', 'cost', 'reviews'] : ['walk', 'cost'])

// What to call the order of a list. While nobody knows a walk or a cost for any of its PGs, they stand by name.
export const orderOf = (sort, pgs) => (['walk', 'cost'].includes(sort) && pgs.length && pgs.every((pg) => ORDERS[sort](pg) == null) ? 'name' : sort)

// A list that this browser saved, as the server would answer now. The server names the order only while ratings are switched on.
export function recall(saved, filters, sort) {
  const list = narrow(saved, filters)
  const used = sort && (saved.sort || !WITH_RATINGS.includes(sort)) ? sort : usualOrder(!!saved.sort)
  const value = (pg) => ORDERS[used](pg) ?? Infinity
  return { ...list, ...(saved.sort && { sort: used }), pgs: list.pgs.toSorted((a, b) => value(a) - value(b) || a.name.localeCompare(b.name)) }
}

// Only what the page knows. An address can be typed by hand.
export const readFilters = (params) => {
  const read = (key, known) => { const value = params.get(key) ?? ''; return known(value) ? value : '' }
  return {
    q: (params.get('q') ?? '').trim().slice(0, 100),
    area: read('area', (v) => AREAS.includes(v)),
    who: read('who', (v) => WHO.includes(v)),
    max: read('max', (v) => /^[1-9]\d{0,6}$/.test(v)),
  }
}

// The choices in words, as they stand in the field of a phone: "Girls, Law Gate, ₹6,000".
export function chosenWords(t, { q, who, area, max }) {
  const words = [q && t('find.typed', { name: q }), t(`find.whoSay.${who || 'any'}`), area || t('find.areaSay'), max ? inr(max * 100) : t('find.costSay')]
  const all = words.filter(Boolean).join(', ')
  return all[0].toUpperCase() + all.slice(1)
}

const ROUND = [1000, 500] // rupees. The finer one only where the PGs cost nearly the same

// The amounts to choose from for the cost at most, in rupees, as in the address. Each one shows other PGs than the one before, never none and never all of them.
// chosen: an amount that has to be there, because someone has it now. most: how many amounts there is room for.
export function costSteps(pgs, chosen, most = 3) {
  const costs = pgs.map(costOf).filter(Boolean).map((paise) => paise / 100)
  const shown = (amount) => costs.filter((cost) => cost <= amount).length
  const [round, finer] = ROUND.map((step) => [...new Set(costs.map((cost) => Math.ceil(cost / step) * step))].filter((amount) => shown(amount) < costs.length))
  let steps = round.length > 1 || round.length >= finer.length ? round : finer
  if (steps.length > most) {
    // Those that part the PGs most evenly: with three, nearest to a quarter, half and three quarters of them.
    const free = new Set(steps)
    const far = (amount, part) => Math.abs(shown(amount) - part * costs.length)
    steps = Array.from({ length: most }, (_, i) => {
      const part = (i + 1) / (most + 1)
      const best = [...free].reduce((a, b) => (far(b, part) < far(a, part) ? b : a))
      free.delete(best)
      return best
    })
  }
  const mine = Number(chosen)
  if (mine && !steps.includes(mine)) {
    const nearest = steps.length === most && steps.reduce((a, b) => (Math.abs(b - mine) < Math.abs(a - mine) ? b : a))
    steps = [...steps.filter((amount) => amount !== nearest), mine]
  }
  return steps.toSorted((a, b) => a - b).map(String)
}

// Nothing fits: every single change that helps, the most likely one first. `all` are the PGs with this name, without other filters.
// change: what to set, count: how many PGs it shows, lowest: the lowest cost among them, in paise.
export function waysOut(all, filters) {
  const ways = []
  const without = (key) => all.filter((pg) => fits(pg, { ...filters, [key]: '' }))
  if (filters.max) {
    const near = without('max')
    const costs = near.map(costOf).filter(Boolean)
    if (costs.length) {
      const lowest = Math.min(...costs)
      const max = String(Math.ceil(lowest / 100 / ROUND[1]) * ROUND[1])
      ways.push({ key: 'max', change: { max }, count: near.filter((pg) => fits(pg, { max })).length, lowest })
    } else if (near.length) ways.push({ key: 'unknown', change: { max: '' }, count: near.length })
  }
  for (const key of ['area', 'who']) {
    const count = filters[key] ? without(key).length : 0
    if (count) ways.push({ key, change: { [key]: '' }, count })
  }
  if (ways.length) return ways
  // The name fits nobody, or more than one filter is in the way.
  return [all.length ? { key: 'several', change: { area: '', who: '', max: '' }, count: all.length } : { key: 'q', change: { q: '' } }]
}

// The name in pieces, [text, found]: the letters that someone typed stand out.
export function marked(name, typed) {
  const [low, q] = [name.toLowerCase(), typed.toLowerCase().trim()]
  const parts = low.includes(q) ? [q] : q.split(/\s+/)
  const found = Array(name.length).fill(false)
  for (const word of parts.filter(Boolean)) { const at = low.indexOf(word); if (at >= 0) found.fill(true, at, at + word.length) }
  const pieces = []
  found.forEach((is, i) => { if (pieces.at(-1)?.[1] === is) pieces.at(-1)[0] += name[i]; else pieces.push([name[i], is]) })
  return pieces
}
