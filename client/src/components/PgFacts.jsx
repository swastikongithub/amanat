import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { costOf } from '../lib/find.js'
import { inr, showDate } from '../lib/format.js'
import { Icon } from './Icon.jsx'
import { Shapes } from './Loading.jsx'

const Lines = ({ rows }) => <dl className="lines">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>

// "What will I really pay each month?" First what students paid, or else the advertised rent, then its parts, then the deposit.
// whole: false while only a list has told about this PG. failed: the rest will not come now.
export const PgCost = memo(function PgCost({ pg, whole, failed }) {
  const { t } = useTranslation()
  const { cost, rent } = pg
  const month = costOf(pg)
  const about = cost ? [rent && t('pg.advertised', { amount: inr(rent) }), t('pg.average', { count: cost.students })].filter(Boolean).join(' ') : t(rent ? 'pg.onlyRent' : 'pg.noRent')
  const parts = cost ? Object.entries(cost.parts ?? {}).filter(([, paise]) => paise).map(([key, paise]) => [t(`rent.${key}`), inr(paise)])
    : [...(rent ? [[t('rent.rent'), inr(rent)]] : []), ...['electricity', 'other'].map((key) => [t(`rent.${key}`), t('pg.ask')])]
  return (
    <section className="sec" id="cost" tabIndex={-1} aria-label={t('pg.cost')}>
      <h2>{t('pg.cost')}</h2>
      {month && <p className="pg-number text-number">{inr(month)}</p>}
      <p className={month ? 'pg-about-it mt-1' : 'pg-about-it mt-3'}>{about}</p>
      {!whole && !failed && <Shapes className="mt-6 max-w-110">{[1, 2, 3].map((n) => <b key={n} className="sk my-5!" />)}</Shapes>}
      {whole && (
        <>
          <Lines rows={parts} />
          <Lines rows={[[t('pg.once'), pg.deposit ? inr(pg.deposit) : t('common.notKnownYet')], [t('pg.due'), t('pg.dueValue')]]} />
          <p className="s mt-2 max-w-110">{t('pg.dueNote')} {pg.rentDate && t('pg.advertisedOn', { amount: inr(rent), date: showDate(pg.rentDate) })}</p>
        </>
      )}
    </section>
  )
})

// What to do before any money changes hands. Its button leaves while the bar above shows the same one.
export function PgBefore({ start, alone }) {
  const { t } = useTranslation()
  return (
    <aside className={alone ? 'side pg-before' : 'side pg-before done'} aria-label={t('pg.before')}>
      <h3>{t('pg.before')}</h3>
      <ul className="mt-2">{t('checks', { returnObjects: true }).map((text) => <li key={text}><Icon name="check" />{text}</li>)}</ul>
      <div className="pg-act"><div><Link className="btn" to={start}>{t('pg.movingIn')}</Link><p className="s">{t('pg.free')}</p></div></div>
    </aside>
  )
}

const FACTS = ['gateCloses', 'meals', 'rooms', 'wifi', 'powerBackup', 'visitors']

export const PgRules = memo(function PgRules({ pg }) {
  const { t } = useTranslation()
  const facts = FACTS.map((key) => [t(`facts.${key}`), pg.facts[key] ?? t('common.notKnownYet')])
  const { operator, earlierNames } = pg
  if (operator) facts.push([t('pg.runBy'), pg.record ? <Link className="lnk" to={`/owners/${operator.id}`}>{operator.name}</Link> : operator.name])
  facts.push([t('pg.photos'), t('pg.noPhotos')])
  if (earlierNames.length) facts.push([t('pg.earlier'), earlierNames.join(', ')])
  return (
    <section className="sec" id="rules" tabIndex={-1} aria-label={t('pg.rules')}>
      <h2>{t('pg.rules')}</h2>
      <dl className="pg-rules">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </section>
  )
})
