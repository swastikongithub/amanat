import { useTranslation } from 'react-i18next'
import { todayInIndia } from '../lib/days.js'
import { inr } from '../lib/format.js'
import { moments } from '../lib/moments.js'
import { chooseRecord } from '../lib/record.js'
import { useStays } from '../lib/stays.js'
import { Row } from './Row.jsx'

// Deposits with other PGs, and how each of them stands. One of them may be late.
export function OtherRecords({ stay }) {
  const { t } = useTranslation()
  const { data } = useStays()
  const others = (data?.stays ?? []).filter((s) => s.id !== stay.id)
  if (!others.length) return null
  return (
    <section className="dep-part">
      <h2>{t('deposit.others')}</h2>
      <ul className="mt-2">
        {others.map((s) => {
          const { now } = moments(s, todayInIndia(), t)
          return (
            <Row
              key={s.id} title={s.pg.name} text={[s.deposit && inr(s.deposit), now.title].filter(Boolean).join('. ')}
              onClick={() => { chooseRecord(s.id); window.scrollTo(0, 0) }}
            />
          )
        })}
      </ul>
    </section>
  )
}
