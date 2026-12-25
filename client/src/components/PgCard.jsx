import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { answerOf, hasLights, statusOf } from '../lib/facts.js'
import { costOf } from '../lib/find.js'
import { inr } from '../lib/format.js'
import { panesOf } from '../lib/light.js'
import { grow, useGrows } from '../lib/pressed.js'
import { usePicker } from './CompareTray.jsx'
import { Lights } from './Lights.jsx'

// One PG of the white list: its picture and four short lines. The whole card opens it, the box beside the name picks it to compare.
export function PgCard({ pg, sky, picked }) {
  const { t } = useTranslation()
  const pick = usePicker()
  const cost = costOf(pg)
  const about = [t(`type.${pg.type}`), pg.area, pg.walkMinutes != null && t('find.min', { count: pg.walkMinutes })].filter(Boolean).join(', ')
  return (
    <li className="card" data-flip-id={pg.id}>
      <Lights sky={sky} panes={panesOf(pg.record)} label={hasLights(pg) ? t('record.bar', pg.record) : undefined} className="h-59 rounded-pic" style={useGrows('card', pg.id)} />
      <div className="card-top">
        <h3><Link to={`/pgs/${pg.id}`} state={{ sky, list: true }} {...grow('card', pg.id)}>{pg.name}</Link></h3>
        <label className="pick"><input className="ck" type="checkbox" checked={picked} onChange={() => pick(pg)} aria-label={t('find.compareLabel', { name: pg.name })} />{t('find.compare')}</label>
      </div>
      <p>{answerOf(t, pg)}</p>
      <p className="text-soft">{about}</p>
      {cost && <p className="text-soft"><b className="text-ink">{inr(cost)}</b> {t(pg.cost ? 'find.month' : 'find.advertised')}</p>}
      {pg.status !== 'confirmed' && <p>{statusOf(t, pg)}</p>}
    </li>
  )
}

// Grey shapes with the size of the cards.
export const LoadingCards = ({ cards = 8 }) => Array.from({ length: cards }, (_, i) => (
  <li key={i} className="card"><b className="sk m-0! h-59! rounded-pic!" /><b className="sk mt-4! w-1/2" /><b className="sk w-3/4" /><b className="sk w-1/3" /></li>
))
