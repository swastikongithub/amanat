import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AREAS, COSTS, NO_FILTERS, WHO, costBars, fits, wayOut } from '../lib/find.js'
import { inr } from '../lib/format.js'
import { useAllPgs } from '../lib/pgList.js'
import { Choices, Field } from './Field.jsx'
import { Sheet, useLast } from './Sheet.jsx'

const PAUSE = 250 // ms after the last letter, or the last move of the slider
const rupees = (amount) => inr(amount * 100)

// What is chosen shows here at once. The address follows, after `pause` ms for something that changes many times in a row.
function useDraft(value, onChange) {
  const [draft, setDraft] = useState(value)
  const waiting = useRef({})
  const newest = useRef(onChange)
  useLayoutEffect(() => { newest.current = onChange })
  // Something else changed the address, such as Back. What someone is typing right now stays, also a space at its end.
  useLayoutEffect(() => {
    setDraft((now) => ({ ...value, ...(now.q?.trim() === value.q && { q: now.q }), ...waiting.current.part }))
  }, [JSON.stringify(value)])
  const send = () => {
    const { part } = waiting.current
    clearTimeout(waiting.current.timer)
    waiting.current = {}
    if (part) newest.current(part)
  }
  useEffect(() => () => clearTimeout(waiting.current.timer), [])
  const set = (part, pause) => {
    setDraft((now) => ({ ...now, ...part }))
    clearTimeout(waiting.current.timer)
    waiting.current = { part: { ...waiting.current.part, ...part }, timer: pause && setTimeout(send, pause) }
    if (!pause) send()
  }
  return [draft, set, send]
}

// What to say when nothing fits, and the smallest change that helps.
export function useWayOut(filters, all) {
  const { t } = useTranslation()
  if (!all) return null
  const { key, change, count, lowest } = wayOut(all, filters)
  const about = { count, area: filters.area, name: filters.q, who: t(`find.whoSay.${filters.who || 'any'}`) }
  return {
    change,
    why: t(`find.way.${key}`, { ...about, amount: lowest && inr(lowest) }),
    action: t(`find.try.${key}`, { ...about, amount: change.max && rupees(change.max) }),
  }
}

// How many PGs cost how much, and a slider under it. All the way to the right means any cost.
function Cost({ value, onChange, pgs, launch }) {
  const { t } = useTranslation()
  const cost = costBars(pgs)
  if (!cost) return <p className="s mt-2">{t('find.way.unknown')}</p>
  const { from, to, step, bars } = cost
  const most = Math.min(to, Math.max(from, Number(value) || to))
  const words = value ? t('find.upTo', { amount: rupees(value) }) : t('find.anyCost')
  const highest = Math.max(...bars)
  return (
    <>
      <p className="s mt-1">{t(launch ? 'find.countedRent' : 'find.counted')}</p>
      <div className="cost-bars" aria-hidden="true">
        {bars.map((n, i) => <i key={i} className={from + i * step < most ? 'on' : ''} style={{ height: `${(n / highest) * 100}%` }} />)}
      </div>
      <input
        className="cost-slide" type="range" min={from} max={to} step={step} value={most} style={{ '--at': `${((most - from) / (to - from)) * 100}%` }} data-first
        aria-label={t('find.ask.max')} aria-valuetext={words} onChange={(e) => onChange(Number(e.target.value) >= to ? '' : e.target.value, PAUSE)}
      />
      <p className="cost-ends"><span>{rupees(from)}</span><b>{words}</b><span>{rupees(to)}</span></p>
      <Choices quiet label={t('find.ask.max')} className="mt-5" value={value} onChange={(v) => onChange(v)} options={[...COSTS.filter((c) => c > from && c < to).map((c) => [String(c), rupees(c)]), ['', t('find.anyCost')]]} />
    </>
  )
}

// One choice of the sentence. The page behind changes at once, and the button says how many PGs it will show.
// ask: q, who, area, max, or null when no sheet is open.
export function FilterSheet({ ask, filters, total, launch, onChange, onClose }) {
  const { t } = useTranslation()
  const kind = useLast(ask)
  const all = useAllPgs(filters.q, !!ask)
  const [draft, set, send] = useDraft(filters, onChange)
  const pgs = all.data?.pgs
  // Counted here, so that the number is there before the server has answered. The server sends 300 PGs at most.
  const count = pgs && all.data.total === pgs.length && draft.q === filters.q ? pgs.filter((pg) => fits(pg, draft)).length : total
  const way = useWayOut(draft, count === 0 && pgs)
  const pick = { quiet: true, className: 'mt-5', label: kind && t(`find.ask.${kind}`), value: draft[kind], onChange: (v) => set({ [kind]: v }) }
  const close = () => { send(); onClose() }
  return (
    <Sheet title={kind ? t(`find.ask.${kind}`) : ''} open={!!ask} onClose={close}>
      <form onSubmit={(e) => { e.preventDefault(); close() }}>
        {kind === 'q' && <Field className="mt-5" label={t('find.name')} type="search" data-first enterKeyHint="search" autoComplete="off" maxLength={100} placeholder={t('find.anyName')} value={draft.q} onChange={(e) => set({ q: e.target.value }, PAUSE)} />}
        {kind === 'who' && <><p className="s mt-1">{t('find.coLiving')}</p><Choices {...pick} options={[['', t('find.anyone')], ...WHO.map((v) => [v, t(`type.${v}`)])]} /></>}
        {kind === 'area' && <Choices {...pick} options={[['', t('find.bothAreas')], ...AREAS.map((a) => [a, a])]} />}
        {kind === 'max' && <Cost value={draft.max} onChange={(max, pause) => set({ max }, pause)} pgs={(pgs ?? []).filter((pg) => fits(pg, { ...draft, max: '' }))} launch={launch} />}
        <div role="status">{way && <p className="note mt-5">{way.why}</p>}</div>
        <div className="sheet-two">
          <button type="button" className="btn2" disabled={!draft[kind]} onClick={() => set({ [kind]: NO_FILTERS[kind] })}>{t('find.clearOne')}</button>
          {way ? <button type="button" className="btn" onClick={() => { set(way.change); onClose() }}>{way.action}</button>
            : <button type="submit" className="btn">{count === undefined ? t('find.clear') : t('find.show', { count })}</button>}
        </div>
      </form>
    </Sheet>
  )
}

// The order of the white list. The row on the water always goes by walking time.
export function OrderSheet({ open, sort, ratings, total, onChange, onClose }) {
  const { t } = useTranslation()
  const [draft, set] = useDraft({ sort }, onChange)
  const orders = ratings ? ['deposit', 'cost', 'walk', 'reviews'] : ['cost', 'walk']
  return (
    <Sheet title={t('find.ask.sort')} open={open} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onClose() }}>
        <Choices quiet className="one-each mt-5" label={t('find.ask.sort')} value={draft.sort} onChange={(v) => set({ sort: v })} options={orders.map((key) => [key, t(`find.order.${key}`)])} />
        <div className="sheet-two"><button type="submit" className="btn">{t('find.show', { count: total ?? 0 })}</button></div>
      </form>
    </Sheet>
  )
}
