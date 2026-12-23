import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { clearPicks, usePicks } from '../lib/picks.js'

export function CompareTray() {
  const { t } = useTranslation()
  const picks = usePicks()
  return (
    <div className="tray" hidden={!picks.length}>
      <div className="w">
        <p className="mr-auto" role="status">{picks.length === 1 ? t('tray.one', { name: picks[0].name }) : picks.map((p) => p.name).join(', ')}</p>
        <button className="lnk" onClick={clearPicks}>{t('tray.clear')}</button>
        <Link className="btn" to="/compare">{t('tray.compare')}</Link>
      </div>
    </div>
  )
}
