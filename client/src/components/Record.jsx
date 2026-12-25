import { useTranslation } from 'react-i18next'
import { Light } from './Light.jsx'

const PARTS = [['onTime', 'bg-act'], ['late', 'bg-cool-3'], ['part', 'bg-warm-3'], ['none', 'bg-night']]
// More blocks than this no longer fit a list on a phone, so each kind becomes one long block.
const MOST_BLOCKS = 40

export const hasCounts = (record) => record?.cases > 0

// How many got it back on time, late, in part, or not at all. The small lights are the key to the colours of the panes.
export function RecordCounts({ record, className = '' }) {
  const { t } = useTranslation()
  return (
    <ul className={`counts ${className}`}>
      {PARTS.map(([key]) => <li key={key}><Light size="count" kind={key} /><p><b>{record[key]}</b> <span className="s">{t(`pg.kind.${key}`)}</span></p></li>)}
    </ul>
  )
}

// One block for each student.
export function RecordBar({ record }) {
  const { t } = useTranslation()
  const kinds = PARTS.filter(([key]) => record[key] > 0)
  return (
    <div className="seg" role="img" aria-label={t('record.bar', record)}>
      {record.cases > MOST_BLOCKS ? kinds.map(([key, colour]) => <i key={key} className={colour} style={{ flexGrow: record[key] }} />)
        : kinds.flatMap(([key, colour]) => Array.from({ length: record[key] }, (_, i) => <i key={key + i} className={colour} />))}
    </div>
  )
}

export function RecordLegend({ record, notes }) {
  const { t } = useTranslation()
  return (
    <ul className="leg">
      {PARTS.map(([key, colour]) => (
        <li key={key}><i className={colour} /><div><p className="font-semibold">{t(`record.count.${key}`, { count: record[key] })}</p>{notes && <p className="s">{t(`record.notes.${key}`)}</p>}</div></li>
      ))}
    </ul>
  )
}
