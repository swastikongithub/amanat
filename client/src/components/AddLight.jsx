import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

// The way to give a PG its first record, or one more.
export function AddLight({ pg }) {
  const { t } = useTranslation()
  return <Link className="add-light" to={`/me/start?pg=${pg.id}`}>{t(pg.record?.tier === 'few' ? 'find.addLight' : 'find.firstLight')}</Link>
}
