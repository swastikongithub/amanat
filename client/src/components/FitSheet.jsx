import { useTranslation } from 'react-i18next'
import { useChoosing } from '../lib/filters.js'
import { AREAS, NO_FILTERS, WHO } from '../lib/find.js'
import { Choices } from './Field.jsx'
import { Cost } from './Filters.jsx'
import { Sheet, useLast } from './Sheet.jsx'

// On phones: every filter and the order in one sheet. The list behind it changes at once.
// sort: the order that is chosen or, before that, the one the list came with.
export function FitSheet({ open, filters, sort, orders, total, onChange, onClose }) {
  const { t } = useTranslation()
  const { draft, set, pgs, count, way, close } = useChoosing({ open, filters, total, onChange, onClose })
  // A name that was searched is one more choice. It stays in view after someone let go of it, so that nothing moves away under the finger.
  const name = useLast(open && filters.q)
  const ask = (key, options, more) => (
    <Choices label={t(`find.fit.${key}`)} value={draft[key]} onChange={(value) => set({ [key]: value })} options={options} {...more} />
  )
  return (
    <Sheet title={t('find.fit.title')} open={open} onClose={close} className="fit">
      <form onSubmit={(e) => { e.preventDefault(); close() }}>
        {name && ask('q', [[name, t('find.typed', { name })], ['', t('find.fit.anyName')]])}
        {ask('who', [['', t('find.anyone')], ...WHO.map((who) => [who, t(`type.${who}`)])], { hint: t('find.coLiving') })}
        {ask('area', [['', t('find.fit.both')], ...AREAS.map((area) => [area, area])])}
        {/* All amounts for this name, whatever else is chosen, so that they stay where they are. */}
        <Cost label={t('find.fit.max')} pgs={pgs} most={2} value={draft.max} onChange={(max) => set({ max })} />
        {ask('sort', orders.map((order) => [order, t(`find.first.${order}`)]), { value: sort })}
        <p role="status" className="sr-only">{way?.why}</p>
        <div className="sheet-end">
          <div className="sheet-two">
            <button type="button" className="btn2" onClick={() => set({ ...NO_FILTERS, sort: '' })}>{t('find.clearOne')}</button>
            {/* When nothing fits, the button itself says so, and does what helps. Its place and its size stay. */}
            {way ? <button type="button" className="btn" onClick={() => { set(way.change); onClose() }}>{t('find.noneThen', { action: way.action })}</button>
              : <button type="submit" className="btn">{count === undefined ? t('find.clear') : t('find.show', { count })}</button>}
          </div>
        </div>
      </form>
    </Sheet>
  )
}
