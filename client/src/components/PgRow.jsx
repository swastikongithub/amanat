import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { inr } from '../lib/format.js'
import { togglePick } from '../lib/picks.js'
import { Star } from './Icon.jsx'
import { RecordBar } from './Record.jsx'

const Cell = ({ label, value, note, none, star, children }) => (
  <div>
    <span className="lab">{label}</span>
    <p className={note === undefined ? 'fig no' : 'fig'}>{star && <Star />}{value}</p>
    {(note ?? none) && <p className="s">{note ?? none}</p>}
    {children}
  </div>
)

function Deposit({ record }) {
  const { t } = useTranslation()
  const label = t('find.deposit')
  if (!record?.cases) return record?.tier === 'few' ? <Cell label={label} value={t('find.few')} /> : <Cell label={label} value={t('find.noRecords')} none={t('find.first')} />
  const back = t('find.back', { full: record.full, count: record.cases })
  const known = record.rating != null ? { value: record.rating.toFixed(1), star: true, note: record.tier === 'early' ? `${t('find.early')}. ${back}` : back } : { value: t('find.tooFew'), none: back }
  return <Cell label={label} {...known}><RecordBar record={record} /></Cell>
}

function Cost({ pg }) {
  const { t } = useTranslation()
  const label = t('find.realCost')
  if (pg.cost) return <Cell label={label} value={inr(pg.cost.total)} note={`${t('find.from', { count: pg.cost.students })}. ${pg.rent ? t('find.advertisedAt', { amount: inr(pg.rent) }) : ''}`} />
  return pg.rent ? <Cell label={label} value={inr(pg.rent)} note={t('find.advertised')} /> : <Cell label={label} value={t('common.notKnown')} />
}

function Reviews({ reviews }) {
  const { t } = useTranslation()
  const label = t('find.reviews')
  if (!reviews?.count) return <Cell label={label} value={t('find.noReviews')} />
  const count = t('find.reviewCount', { count: reviews.count })
  return reviews.score ? <Cell label={label} value={reviews.score.toFixed(1)} star note={count} /> : <Cell label={label} value={t('find.noScore')} none={count} />
}

export function PgRow({ pg, picked }) {
  const { t } = useTranslation()
  const about = [t(`type.${pg.type}`), pg.area, pg.walkMinutes != null && t('find.walk', { count: pg.walkMinutes })].filter(Boolean).join(', ')
  return (
    <li className="row">
      <div>
        <Link className="name" to={`/pgs/${pg.id}`}>{pg.name}</Link>
        <p className="s">{about}</p>
        {pg.status !== 'confirmed' && <p className="s">{t(`find.${pg.status}`)}</p>}
      </div>
      <Deposit record={pg.record} />
      {pg.record?.wait != null ? <Cell label={t('find.wait')} value={t('find.days', { count: pg.record.wait })} note={t(pg.record.wait <= 30 ? 'find.inside' : 'find.over')} /> : <Cell label={t('find.wait')} value={t('common.notKnown')} />}
      <Cost pg={pg} />
      <Reviews reviews={pg.reviews} />
      <label className="cmp">
        <input className="ck" type="checkbox" checked={picked} onChange={() => togglePick(pg)} aria-label={t('find.compareLabel', { name: pg.name })} />
        {t('find.compare')}
      </label>
    </li>
  )
}

export function LoadingRows({ rows = 6 }) {
  return Array.from({ length: rows }, (_, i) => (
    <li key={i} className="row">
      <div><b className="sk h-5 w-37.5" /><b className="sk w-50" /></div>
      <div><b className="sk h-5 w-16" /><b className="sk w-32.5" /></div>
      <div><b className="sk h-5 w-18" /></div>
      <div><b className="sk h-5 w-18" /><b className="sk w-27.5" /></div>
      <div><b className="sk h-5 w-14" /></div>
    </li>
  ))
}
