import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { clearPicks, usePicks } from '../lib/picks.js'

// The PGs that someone picked to compare, at the bottom of the list. It never lies over the first screen, which has buttons of its own there.
export function CompareTray() {
  const { t } = useTranslation()
  const picks = usePicks()
  return (
    <div className="tray" hidden={!picks.length}>
      <p role="status">{picks.length < 2 && <span>{t('tray.more')}</span>}<b>{picks.map((p) => p.name).join(', ')}</b></p>
      <button type="button" className="lnk" onClick={clearPicks}>{t('tray.clear')}</button>
      <Link className="btn short" to="/compare">{t('tray.compare', { count: picks.length })}</Link>
    </div>
  )
}
