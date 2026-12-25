import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { scrollSoftly } from '../lib/sections.js'

// The names of the sections. A press goes there, and the address keeps it. `steps` counts how far back the list is, see Back.
export function PgNames({ names, now, className, inert }) {
  const { t } = useTranslation()
  const { state, hash } = useLocation()
  const steps = state?.steps ?? 0
  return (
    <nav aria-label={t('pg.onPage')} className={className} inert={inert}>
      {names.map((id) => (
        <Link
          key={id} to={`#${id}`} state={{ ...state, steps: steps + (hash === `#${id}` ? 0 : 1) }} aria-current={now === id ? 'location' : undefined}
          onClick={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) scrollSoftly() }}
        >
          {t(`pg.tab.${id}`)}
        </Link>
      ))}
    </nav>
  )
}

// It takes over from the header once the first screen has gone: the PG's name, the sections, and the main button.
// On a phone it holds only the sections. The main button stands at the bottom there.
export function PgBar({ pg, names, now, shown, start }) {
  const { t } = useTranslation()
  return (
    <div className={shown ? 'pg-bar on' : 'pg-bar'} inert={!shown}>
      <div className="w pg-bar-in">
        <b className="wide-only">{pg.name}</b>
        <PgNames names={names} now={now} />
        <Link className="btn short wide-only" to={start}>{t('pg.movingIn')}</Link>
      </div>
    </div>
  )
}
