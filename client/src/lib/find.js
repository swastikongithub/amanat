// What Find a PG works out by itself. The rules for area, type and cost are the same as on the server, in routes/pgs.js.
export const AREAS = ['Law Gate', 'Green Valley']
export const WHO = ['boys', 'girls']
export const COSTS = [8000, 9000]
export const NO_FILTERS = { q: '', area: '', who: '', max: '' }

// What a month costs, in paise: what students really paid, or else the advertised rent.
export const costOf = (pg) => pg.cost?.total ?? pg.rent

const RULES = {
  area: (pg, area) => pg.area === area,
  who: (pg, who) => pg.type === who || pg.type === 'co-living',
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

const STEP = 500
const MOST_BARS = 16

// How many PGs cost how much, for the bars above the slider. Rupees. null when no cost is known.
export function costBars(pgs) {
  const costs = pgs.map(costOf).filter(Boolean).map((paise) => paise / 100)
  if (!costs.length) return null
  const from = Math.floor(Math.min(...costs) / 1000) * 1000
  const high = Math.max(...costs)
  const step = Math.max(1, Math.ceil((high - from) / STEP / MOST_BARS)) * STEP
  const count = Math.max(2, Math.ceil((high - from) / step))
  const bars = Array(count).fill(0)
  for (const cost of costs) bars[Math.max(0, Math.ceil((cost - from) / step) - 1)]++
  return { from, to: from + count * step, step, bars }
}

// Nothing fits: which filter is in the way, and the smallest change that helps. `all` are the PGs with this name, without other filters.
// change: what to set, count: how many PGs it shows, lowest: the lowest cost among them, in paise.
export function wayOut(all, filters) {
  const without = (key) => all.filter((pg) => fits(pg, { ...filters, [key]: '' }))
  if (filters.max) {
    const near = without('max')
    const costs = near.map(costOf).filter(Boolean)
    if (costs.length) {
      const lowest = Math.min(...costs)
      const max = String(Math.ceil(lowest / 100 / STEP) * STEP)
      return { key: 'max', change: { max }, count: near.filter((pg) => fits(pg, { max })).length, lowest }
    }
    if (near.length) return { key: 'unknown', change: { max: '' }, count: near.length }
  }
  for (const key of ['area', 'who']) {
    const count = filters[key] ? without(key).length : 0
    if (count) return { key, change: { [key]: '' }, count }
  }
  // The name fits nobody, or more than one filter is in the way.
  return all.length ? { key: 'several', change: { area: '', who: '', max: '' }, count: all.length } : { key: 'q', change: { q: '' } }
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
