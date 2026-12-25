import { useTranslation } from 'react-i18next'
import { Light } from './Light.jsx'

const KINDS = ['onTime', 'late', 'part', 'none']

export const hasCounts = (record) => record?.cases > 0

// How many got it back on time, late, in part, or not at all. The small lights are the key to the colours of the panes.
export function RecordCounts({ record, className = '' }) {
  const { t } = useTranslation()
  return (
    <ul className={`counts ${className}`}>
      {KINDS.map((key) => <li key={key}><Light size="count" kind={key} /><p><b>{record[key]}</b> <span className="s">{t(`pg.kind.${key}`)}</span></p></li>)}
    </ul>
  )
}
