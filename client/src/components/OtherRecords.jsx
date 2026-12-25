import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { todayInIndia } from '../lib/days.js'
import { inr } from '../lib/format.js'
import { moments } from '../lib/moments.js'
import { chooseRecord } from '../lib/record.js'
import { useStays } from '../lib/stays.js'
import { Row } from './Row.jsx'

// The page is another one now, so the keyboard and a screen reader begin at its name.
function show(id) {
  flushSync(() => chooseRecord(id))
  window.scrollTo(0, 0)
  const name = document.querySelector('#main h1')
  name.tabIndex = -1
  name.focus({ preventScroll: true })
}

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
              onClick={() => show(s.id)}
            />
          )
        })}
      </ul>
    </section>
  )
}
