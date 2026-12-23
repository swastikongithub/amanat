import { useTranslation } from 'react-i18next'
import { todayInIndia } from '../lib/days.js'
import { inr } from '../lib/format.js'
import { moments } from '../lib/moments.js'
import { chooseRecord } from '../lib/record.js'
import { useStays } from '../lib/stays.js'

// Deposits with other PGs, and how each of them stands. One of them may be late.
export function OtherRecords({ stay }) {
  const { t } = useTranslation()
  const { data } = useStays()
  const others = (data?.stays ?? []).filter((s) => s.id !== stay.id)
  if (!others.length) return null
  return (
    <section className="mb-14">
      <h2>{t('deposit.others')}</h2>
      <ul className="mt-4 border-b border-line">
        {others.map((s) => {
          const { at, list } = moments(s, todayInIndia(), t)
          return (
            <li key={s.id} className="file">
              <div><h3 className="wrap-anywhere">{s.pg.name}</h3><p className="s">{s.deposit && `${inr(s.deposit)}. `}{list[at].title}</p></div>
              <button className="btn2" aria-label={t('owner.openLabel', { name: s.pg.name })} onClick={() => { chooseRecord(s.id); window.scrollTo(0, 0) }}>{t('owner.open')}</button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
