import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { costOf } from '../lib/find.js'
import { inr, showDate } from '../lib/format.js'
import { rulesOf } from '../lib/pg.js'
import { Shapes } from './Loading.jsx'
import { Night } from './Night.jsx'
import { Pane } from './Pane.jsx'

export const Lines = ({ rows, className = '' }) => <dl className={`lines ${className}`}>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>

// Where the cost comes from, in one or two sentences: what students paid, or else the advertised rent.
export function costWords(t, { cost, rent }) {
  if (!cost) return [t(rent ? 'pg.onlyRent' : 'pg.noRent')]
  return [t('pg.average', { count: cost.students }), ...(rent ? [t('pg.advertised', { amount: inr(rent) })] : [])]
}

// What a month is made of, and what has to be paid once. total: the sum too, where the large number is out of sight.
export function CostParts({ pg, total }) {
  const { t } = useTranslation()
  const { cost, rent } = pg
  const parts = cost ? Object.entries(cost.parts ?? {}).filter(([, paise]) => paise).map(([key, paise]) => [t(`rent.${key}`), inr(paise)])
    : [...(rent ? [[t('rent.rent'), inr(rent)]] : []), ...['electricity', 'other'].map((key) => [t(`rent.${key}`), t('pg.ask')])]
  if (total && cost) parts.push([t('rent.total'), <b>{inr(cost.total)}</b>])
  return (
    <>
      <Lines rows={parts} />
      <Lines rows={[[t('pg.once'), pg.deposit ? inr(pg.deposit) : t('common.notKnownYet')], [t('pg.due'), t('pg.dueValue')]]} />
      <p className="s mt-2 max-w-110">{t('pg.dueNote')} {rent && pg.rentDate && t('pg.advertisedOn', { amount: inr(rent), date: showDate(pg.rentDate) })}</p>
    </>
  )
}

// "What will I really pay each month?" First what students paid, or else the advertised rent, then its parts, then the deposit.
// whole: false while only a list has told about this PG. failed: the rest will not come now.
export const PgCost = memo(function PgCost({ pg, whole, failed }) {
  const { t } = useTranslation()
  const month = costOf(pg)
  return (
    <section className="sec" id="cost" tabIndex={-1} aria-label={t('pg.cost')}>
      <h2>{t('pg.cost')}</h2>
      {month && <p className="pg-number text-number">{inr(month)}</p>}
      <p className={month ? 'pg-about-it mt-1' : 'pg-about-it mt-3'}>{costWords(t, pg).toReversed().join(' ')}</p>
      {!whole && !failed && <Shapes className="mt-6 max-w-110">{[1, 2, 3].map((n) => <b key={n} className="sk my-5!" />)}</Shapes>}
      {whole && <CostParts pg={pg} />}
    </section>
  )
})

export function Checks() {
  const { t } = useTranslation()
  return (
    <>
      <h3 className="pg-checks-title">{t('pg.before')}</h3>
      <ul className="pg-checks">{t('checks', { returnObjects: true }).map((text) => <li key={text}>{text}</li>)}</ul>
    </>
  )
}

// What to do before any money changes hands. Its button leaves while the bar above shows the same one.
export function PgBefore({ start, alone }) {
  const { t } = useTranslation()
  return (
    <Night label={t('pg.before')} className={alone ? 'pg-before' : 'pg-before done'}>
      <Checks />
      <div className="pg-act"><div><Link className="btn" to={start}>{t('pg.movingIn')}</Link><p className="s">{t('pg.free')}</p></div></div>
    </Night>
  )
}

export function RuleList({ pg }) {
  const { t } = useTranslation()
  const { operator, record } = pg
  // An owner's page shows their record, so without records there is none.
  const show = ([key, , value]) => (key === 'runBy' && record ? <Pane quiet arrow="next" to={`/owners/${operator.id}`}>{value}</Pane> : value ?? t('common.notKnownYet'))
  return <dl className="pg-rules">{rulesOf(t, pg).map((rule) => <div key={rule[0]}><dt>{rule[1]}</dt><dd>{show(rule)}</dd></div>)}</dl>
}

export const PgRules = memo(function PgRules({ pg }) {
  const { t } = useTranslation()
  return (
    <section className="sec" id="rules" tabIndex={-1} aria-label={t('pg.rules')}>
      <h2>{t('pg.rules')}</h2>
      <RuleList pg={pg} />
    </section>
  )
})
