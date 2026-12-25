import { useTranslation } from 'react-i18next'
import { PAUSE, useChoosing, useDraft, useOnOpen } from '../lib/filters.js'
import { AREAS, NO_FILTERS, WHO, costSteps, fits } from '../lib/find.js'
import { inr } from '../lib/format.js'
import { Choices, Field } from './Field.jsx'
import { Sheet, useLast } from './Sheet.jsx'

// Any cost, and two or three amounts that make a difference for these PGs. mine: the amount that was chosen before.
// Until the PGs are there, nobody can say that their cost is not known.
export function Cost({ pgs, value, mine, most, onChange, ...choices }) {
  const { t } = useTranslation()
  const steps = costSteps(pgs ?? [], mine, most)
  if (pgs && !steps.length) return <p className="s mt-2">{t(pgs.some((pg) => fits(pg, { max: Infinity })) ? 'find.oneCost' : 'find.way.unknown')}</p>
  return <Choices {...choices} value={value} onChange={onChange} options={[['', t('find.anyCost')], ...steps.map((amount) => [amount, inr(amount * 100)])]} />
}

// On computers: one choice of the sentence. The button says how many PGs it will show.
// ask: q, who, area, max, or null when no sheet is open.
export function FilterSheet({ ask, filters, total, onChange, onClose }) {
  const { t } = useTranslation()
  const kind = useLast(ask)
  const amount = useOnOpen(!!ask, filters.max)
  const { draft, set, pgs, count, way, close } = useChoosing({ open: !!ask, filters, total, onChange, onClose })
  const pick = { quiet: true, className: 'mt-5', label: kind && t(`find.ask.${kind}`), value: draft[kind], onChange: (v) => set({ [kind]: v }) }
  return (
    <Sheet title={kind ? t(`find.ask.${kind}`) : ''} open={!!ask} onClose={close}>
      <form onSubmit={(e) => { e.preventDefault(); close() }}>
        {kind === 'q' && (
          <Field
            className="mt-5" label={t('find.name')} type="search" data-first enterKeyHint="search" autoComplete="off" maxLength={100}
            placeholder={t('find.anyName')} value={draft.q} onChange={(e) => set({ q: e.target.value }, PAUSE)}
          />
        )}
        {kind === 'who' && <><p className="s mt-1">{t('find.coLiving')}</p><Choices {...pick} options={[['', t('find.anyone')], ...WHO.map((v) => [v, t(`type.${v}`)])]} /></>}
        {kind === 'area' && <Choices {...pick} options={[['', t('find.bothAreas')], ...AREAS.map((a) => [a, a])]} />}
        {kind === 'max' && <Cost {...pick} mine={amount} pgs={pgs?.filter((pg) => fits(pg, { ...draft, max: '' }))} />}
        <p role="status" className={way ? 's mt-5' : undefined}>{way?.why}</p>
        <div className="sheet-two">
          <button type="button" className="btn2" onClick={() => set({ [kind]: NO_FILTERS[kind] })}>{t('find.clearOne')}</button>
          {way ? <button type="button" className="btn" onClick={() => { set(way.change); onClose() }}>{way.action}</button>
            : <button type="submit" className="btn">{count === undefined ? t('find.clear') : t('find.show', { count })}</button>}
        </div>
      </form>
    </Sheet>
  )
}

// On computers: the order of the white list. The row on the water always goes by walking time.
export function OrderSheet({ open, sort, orders, total, onChange, onClose }) {
  const { t } = useTranslation()
  const [draft, set] = useDraft({ sort }, onChange)
  return (
    <Sheet title={t('find.ask.sort')} open={open} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onClose() }}>
        <Choices quiet className="one-each mt-5" label={t('find.ask.sort')} value={draft.sort} onChange={(v) => set({ sort: v })} options={orders.map((key) => [key, t(`find.order.${key}`)])} />
        <div className="sheet-two"><button type="submit" className="btn">{t('find.show', { count: total ?? 0 })}</button></div>
      </form>
    </Sheet>
  )
}
