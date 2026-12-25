import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { scrollSoftly } from '../lib/sections.js'
import { Pane } from './Pane.jsx'

// The names of the sections. A press goes there, and the address keeps it. `steps` counts how far back the list is, see Back.
export function PgNames({ names, now, className, inert }) {
  const { t } = useTranslation()
  const { state, hash } = useLocation()
  const steps = state?.steps ?? 0
  return (
    <nav aria-label={t('pg.onPage')} className={className} inert={inert}>
      {names.map((id) => (
        <Pane
          key={id} to={`#${id}`} current={now === id} state={{ ...state, steps: steps + (hash === `#${id}` ? 0 : 1) }} aria-current={now === id ? 'location' : undefined}
          onClick={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) scrollSoftly() }}
        >
          {t(`pg.tab.${id}`)}
        </Pane>
      ))}
    </nav>
  )
}

// It takes over from the header once the first screen has gone: the PG's name, the sections, and the main button. Not on phones.
export function PgBar({ pg, names, now, shown, start }) {
  const { t } = useTranslation()
  return (
    <div className={shown ? 'pg-bar on' : 'pg-bar'} inert={!shown}>
      <div className="w pg-bar-in">
        <b>{pg.name}</b>
        <PgNames names={names} now={now} />
        <Link className="btn short" to={start}>{t('pg.movingIn')}</Link>
      </div>
    </div>
  )
}
