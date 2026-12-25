import { useTranslation } from 'react-i18next'
import { inr, showMonth } from '../lib/format.js'
import { rowsOf } from '../lib/pg.js'
import { Light } from './Light.jsx'
import { Pane } from './Pane.jsx'
import { Sheet } from './Sheet.jsx'

const KINDS = ['onTime', 'late', 'part', 'none']
const HOW_FULL = { onTime: 1, late: 1, part: 0.5, none: 0 }

// The rating, and the page that says how it is worked out.
function Rating({ record: { rating, tier, cases } }) {
  const { t } = useTranslation()
  return (
    <>
      {rating == null ? <p className="mt-3">{t('record.noRating')}</p> : (
        <p className="pg-score"><b className="text-number">{rating.toFixed(1)}</b><span className="pg-about-it">{t(tier === 'early' ? 'record.earlyOf' : 'record.ratingOf', { count: cases })}</span></p>
      )}
      <Pane className="mt-4" arrow="next" to="/how">{t('pg.method')}</Pane>
    </>
  )
}

// How many of each kind, with what each colour means.
function Meaning({ record }) {
  const { t } = useTranslation()
  return (
    <ul className="pg-kinds">
      {KINDS.map((kind) => <li key={kind}><Light size="step" kind={kind} fill={HOW_FULL[kind]} /><p><b>{t(`record.count.${kind}`, { count: record[kind] })}</b><span>{t(`record.notes.${kind}`)}</span></p></li>)}
    </ul>
  )
}

function OwnerSays({ says }) {
  const { t } = useTranslation()
  return says ? <><h3 className="mt-7">{t('pg.ownerSays')}</h3><p className="mt-1 whitespace-pre-line wrap-anywhere">{says}</p></> : null
}

// What a reader needs to judge the numbers: the other PGs of this owner, and where the cases come from.
function Behind({ record, operator }) {
  const { t } = useTranslation()
  const together = operator?.record
  return (
    <>
      {together?.cases > record.cases && (
        <>
          <p className="mt-7">{t('record.together', { name: operator.name, full: together.full, count: together.cases })} {together.rating != null && t('record.togetherRating', { rating: together.rating.toFixed(1) })}</p>
          <Pane className="mt-3" arrow="next" to={`/owners/${operator.id}`}>{t('pg.theirPgs', { name: operator.name })}</Pane>
        </>
      )}
      <p className="s mt-6">
        {record.tracked > 0 && t('record.tracked', { count: record.tracked })} {record.reported > 0 && t('record.reported', { count: record.reported })} {record.disputed > 0 && t('record.disputed', { count: record.disputed })} {t('record.updated', { month: showMonth(record.month) })}
      </p>
    </>
  )
}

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
export function RecordSheet({ pg: { record, operator, says }, open, onClose }) {
  const { t } = useTranslation()
  return (
    <Sheet wide title={t('pg.record')} open={open} onClose={onClose}>
      <Rating record={record} />
      <Meaning record={record} />
      <OwnerSays says={says} />
      {record.lines && <><h3 className="mt-7">{t('pg.cases', { count: record.cases })}</h3><Cases lines={record.lines} /></>}
      <Behind record={record} operator={operator} />
    </Sheet>
  )
}

// The same on a phone: one row for each deposit, with its light. The counts stand on the page already, so the rows come sooner.
export function DepositsSheet({ pg: { record, operator, says }, open, onClose }) {
  const { t } = useTranslation()
  const rows = rowsOf(t, record)
  return (
    <Sheet title={t('pg.record')} open={open} onClose={onClose}>
      <Rating record={record} />
      <OwnerSays says={says} />
      {rows && (
        <>
          <h3 className="mt-7">{t('pg.cases', { count: record.cases })}</h3>
          <ul className="pg-deposits">{rows.map(({ kind, fill, title, text }, i) => <li key={i}><Light size="step" kind={kind} fill={fill} /><p>{title}<span>{text}</span></p></li>)}</ul>
        </>
      )}
      <h3 className="mt-7">{t('pg.colours')}</h3>
      <Meaning record={record} />
      <Behind record={record} operator={operator} />
    </Sheet>
  )
}
