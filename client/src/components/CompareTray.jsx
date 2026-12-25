import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { getPicks, mostPicks, setPicks, togglePick, usePicks } from '../lib/picks.js'
import { Pane } from './Pane.jsx'
import { toast } from './Toast.jsx'

// Picks a PG to compare, or lets it go. When there is no more room, it takes the place of the first one, which is said and can be undone.
// first: say what comes next after the first pick, where the bar below cannot be seen.
// onOut(words, undo): says it where the message of the page cannot be seen, as in a sheet. Without words there is nothing to say any more.
export function usePicker() {
  const { t } = useTranslation()
  return (pg, { first, onOut = toast } = {}) => {
    const before = getPicks()
    togglePick(pg)
    const now = getPicks()
    const out = now.some((p) => p.id === pg.id) && before.find((p) => !now.some((n) => n.id === p.id))
    if (out) onOut(t('tray.full', { count: mostPicks(), name: out.name }), async () => setPicks(before))
    else if (onOut !== toast) onOut()
    else if (first && now.length === 1) toast(t('tray.first', { name: now[0].name }))
  }
}

// "Compare", and "Added" on dark glass once the PG is picked.
export function PickPane({ pg, picked, className, ...say }) {
  const { t } = useTranslation()
  const pick = usePicker()
  return (
    <Pane className={className} aria-pressed={picked} aria-label={t(picked ? 'find.addedLabel' : 'find.compareLabel', { name: pg.name })} onClick={() => pick(pg, say)}>
      {t(picked ? 'find.added' : 'find.compare')}
    </Pane>
  )
}

// Picks one PG where there is no bar below. Once two or three are picked, the next step is to see them.
export function ComparePick({ pg, className }) {
  const { t } = useTranslation()
  const picks = usePicks()
  const picked = picks.some((p) => p.id === pg.id)
  if (picked && picks.length > 1) return <Pane className={className} to="/compare" arrow="next">{t('find.comparePicked', { count: picks.length })}</Pane>
  return <PickPane pg={pg} picked={picked} first className={className} />
}

// The PGs that someone picked. It belongs to the bottom edge of the list, and takes the whole width.
export function CompareTray() {
  const { t } = useTranslation()
  const picks = usePicks()
  const clear = () => { setPicks([]); toast(t('tray.cleared'), async () => setPicks(picks)) }
  return (
    <div className="tray" hidden={!picks.length}>
      <div>
        <p role="status"><b>{picks.map((p) => p.name).join(', ')}</b>{picks.length < 2 && <span>{t('tray.need.3.1')}</span>}</p>
        <Pane onClick={clear}>{t('tray.clear')}</Pane>
        <Link className="btn short" to="/compare">{t('tray.compare', { count: picks.length })}</Link>
      </div>
    </div>
  )
}
