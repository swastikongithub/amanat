import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { inr } from '../lib/format.js'
import { togglePick } from '../lib/picks.js'

const Cell = ({ label, value, note, none }) => (
  <div>
    <span className="lab">{label}</span>
    <p className={note === undefined ? 'fig no' : 'fig'}>{value}</p>
    {(note ?? none) && <p className="s">{note ?? none}</p>}
  </div>
)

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
      <Cell label={t('find.deposit')} value={t('find.noRecords')} none={t('find.first')} />
      <Cell label={t('find.wait')} value={t('common.notKnown')} />
      {pg.rent ? <Cell label={t('find.realCost')} value={inr(pg.rent)} note={t('find.advertised')} /> : <Cell label={t('find.realCost')} value={t('common.notKnown')} />}
      <Cell label={t('find.reviews')} value={t('find.noReviews')} />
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
