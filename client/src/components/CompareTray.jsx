import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { getPicks, setPicks, togglePick, usePicks } from '../lib/picks.js'
import { Icon } from './Icon.jsx'
import { toast } from './Toast.jsx'

// Picks a PG to compare, or lets it go. There is room for three: a fourth takes the place of the first, which is said and can be undone.
// first: say what comes next after the first pick, where the bar below cannot be seen.
export function usePicker() {
  const { t } = useTranslation()
  return (pg, { first } = {}) => {
    const before = getPicks()
    togglePick(pg)
    const now = getPicks()
    const out = now.some((p) => p.id === pg.id) && before.find((p) => !now.some((n) => n.id === p.id))
    if (out) toast(t('tray.full', { name: out.name }), async () => setPicks(before))
    else if (first && now.length === 1) toast(t('tray.first', { name: now[0].name }))
  }
}

// Picks one PG where there is no bar below. Once two or three are picked, the next step is to see them.
export function ComparePick({ pg, className, children }) {
  const { t } = useTranslation()
  const picks = usePicks()
  const pick = usePicker()
  const picked = picks.some((p) => p.id === pg.id)
  if (picked && picks.length > 1) return <Link className={className} to="/compare">{t('find.comparePicked', { count: picks.length })}</Link>
  return (
    <button type="button" className={className} aria-pressed={picked} aria-label={children ? undefined : t('find.compareLabel', { name: pg.name })} onClick={() => pick(pg, { first: true })}>
      {picked && <Icon name="check" />}{children ?? t('find.compare')}
    </button>
  )
}

// The PGs that someone picked, at the bottom of the list. It never lies over the first screen, which has buttons of its own there.
export function CompareTray() {
  const { t } = useTranslation()
  const picks = usePicks()
  const clear = () => { setPicks([]); toast(t('tray.cleared'), async () => setPicks(picks)) }
  return (
    <div className="tray" hidden={!picks.length}>
      <p role="status">{picks.length < 2 && <span>{t('tray.more')}</span>}<b>{picks.map((p) => p.name).join(', ')}</b></p>
      <button type="button" className="lnk" onClick={clear}>{t('tray.clear')}</button>
      <Link className="btn short" to="/compare">{t('tray.compare', { count: picks.length })}</Link>
    </div>
  )
}
