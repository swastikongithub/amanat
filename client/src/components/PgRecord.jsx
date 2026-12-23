import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { inr, showMonth } from '../lib/format.js'
import { RecordBar, RecordLegend } from './Record.jsx'

export const hasCounts = (record) => record?.cases > 0

function Cases({ lines }) {
  const { t } = useTranslation()
  return (
    <table className="t mt-4">
      <thead><tr>{['left', 'paid', 'got', 'when'].map((k) => <th key={k} scope="col">{t(`record.table.${k}`)}</th>)}</tr></thead>
      <tbody>
        {lines.map((c, i) => (
          <tr key={i}><td>{c.year}</td><td>{inr(c.paid)}</td><td>{inr(c.back)}</td><td>{c.days != null ? t('record.after', { count: c.days }) : t(c.back ? 'record.partBack' : 'record.notReturned')}</td></tr>
        ))}
      </tbody>
    </table>
  )
}

// "Will I get my deposit back?" with counts, a rating from 5 cases, and what a reader needs to judge it.
export function PgRecord({ record, operator }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const all = operator?.record
  const together = hasCounts(all) && all.cases !== record.cases && (
    <p className="mt-4">{t('record.together', { name: operator.name, full: all.full, count: all.cases })} {all.rating != null && t('record.togetherRating', { rating: all.rating.toFixed(1) })}</p>
  )
  if (!hasCounts(record)) {
    return <><p className="lead mt-3">{t(record.tier === 'few' ? 'record.few' : 'pg.noRecord')}</p>{together}<Link className="lnk mt-3" to="/how">{t('pg.method')}</Link></>
  }
  return (
    <>
      <p className="lead mt-3">{t('record.lead', { full: record.full, count: record.cases })} {record.wait != null && t('record.wait', { count: record.wait })}</p>
      <div className="mt-6"><RecordBar record={record} big /></div>
      <RecordLegend record={record} notes />
      <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-1">
        <p>{record.rating != null ? t(record.tier === 'early' ? 'record.early' : 'record.rating', { rating: record.rating.toFixed(1) }) : t('record.noRating')}</p>
        <Link className="lnk" to="/how">{t('pg.method')}</Link>
        {record.lines && <button className="lnk" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'record.hide' : 'record.see', { count: record.cases })}</button>}
      </div>
      {open && <Cases lines={record.lines} />}
      {together}
      <p className="s mt-4">
        {record.tracked > 0 && t('record.tracked', { count: record.tracked })} {record.reported > 0 && t('record.reported', { count: record.reported })} {record.disputed > 0 && t('record.disputed', { count: record.disputed })} {t('record.updated', { month: showMonth(record.month) })}
      </p>
    </>
  )
}
