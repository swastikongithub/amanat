import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { inr, showMonth } from '../lib/format.js'
import { Sheet } from './Sheet.jsx'

const KINDS = ['onTime', 'late', 'part', 'none']

function Cases({ lines }) {
  const { t } = useTranslation()
  const when = ({ days, back }) => (days != null ? t('record.after', { count: Math.max(0, days) }) : t(back ? 'record.partBack' : 'record.notReturned'))
  return (
    <table className="t mt-3">
      <thead><tr>{['left', 'paid', 'got', 'when'].map((k) => <th key={k} scope="col">{t(`record.table.${k}`)}</th>)}</tr></thead>
      <tbody>{lines.map((c, i) => <tr key={i}><td>{c.year}</td><td>{inr(c.paid)}</td><td>{inr(c.back)}</td><td>{when(c)}</td></tr>)}</tbody>
    </table>
  )
}

// Everything behind "9 of 12 got all of it back": the rating and how it is worked out, what each colour means, every single
// case from 5 on, the owner's words, and what a reader needs to judge it.
export function RecordSheet({ pg, open, onClose }) {
  const { t } = useTranslation()
  const { record, operator, says } = pg
  const together = operator?.record
  const { rating, tier, cases } = record
  return (
    <Sheet wide title={t('pg.record')} open={open} onClose={onClose}>
      {rating == null ? <p className="mt-3">{t('record.noRating')}</p> : (
        <p className="pg-score"><b className="text-number">{rating.toFixed(1)}</b><span className="pg-about-it">{t(tier === 'early' ? 'record.earlyOf' : 'record.ratingOf', { count: cases })}</span></p>
      )}
      <Link className="lnk" to="/how">{t('pg.method')}</Link>
      <ul className="key kinds">
        {KINDS.map((kind) => <li key={kind}><i className={kind} /><p><b>{t(`record.count.${kind}`, { count: record[kind] })}</b><span>{t(`record.notes.${kind}`)}</span></p></li>)}
      </ul>
      {says && <div className="note mt-6"><h3>{t('pg.ownerSays')}</h3><p className="mt-1 whitespace-pre-line wrap-anywhere">{says}</p></div>}
      {record.lines && <><h3 className="mt-7">{t('pg.cases', { count: cases })}</h3><Cases lines={record.lines} /></>}
      {together?.cases > cases && (
        <p className="mt-6">
          {t('record.together', { name: operator.name, full: together.full, count: together.cases })} {together.rating != null && t('record.togetherRating', { rating: together.rating.toFixed(1) })}
          {' '}<Link className="lnk" to={`/owners/${operator.id}`}>{t('pg.theirPgs', { name: operator.name })}</Link>
        </p>
      )}
      <p className="s mt-6">
        {record.tracked > 0 && t('record.tracked', { count: record.tracked })} {record.reported > 0 && t('record.reported', { count: record.reported })} {record.disputed > 0 && t('record.disputed', { count: record.disputed })} {t('record.updated', { month: showMonth(record.month) })}
      </p>
    </Sheet>
  )
}
