import { useTranslation } from 'react-i18next'

const PARTS = [['onTime', 'bg-blue'], ['late', 'bg-blue-pale'], ['part', 'bg-rust-pale'], ['none', 'bg-rust']]
// More blocks than this no longer fit a list on a phone, so each kind becomes one long block.
const MOST_BLOCKS = 40

// One block for each student.
export function RecordBar({ record, big }) {
  const { t } = useTranslation()
  const kinds = PARTS.filter(([key]) => record[key] > 0)
  return (
    <div className={big ? 'seg big' : 'seg'} role="img" aria-label={t('record.bar', record)}>
      {record.cases > MOST_BLOCKS ? kinds.map(([key, colour]) => <i key={key} className={colour} style={{ flexGrow: record[key] }} />)
        : kinds.flatMap(([key, colour]) => Array.from({ length: record[key] }, (_, i) => <i key={key + i} className={colour} />))}
    </div>
  )
}

export function RecordKey() {
  const { t } = useTranslation()
  return (
    <div className="key s mt-3">
      <span>{t('record.block')}</span>
      {PARTS.map(([key, colour]) => <span key={key}><i className={colour} />{t(`record.key.${key}`)}</span>)}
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
