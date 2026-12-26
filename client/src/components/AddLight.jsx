import { useTranslation } from 'react-i18next'
import { Pane } from './Pane.jsx'

// The way to give a PG its first record, or one more. On a sky it is only words. short: the words for a phone, on white, as a pane.
export function AddLight({ pg, short }) {
  const { t } = useTranslation()
  return <Pane quiet={!short} arrow="next" to={`/me/start?pg=${pg.id}`}>{t(pg.record?.tier === 'few' ? 'find.addLight' : short ? 'pg.beFirst' : 'find.firstLight')}</Pane>
}
