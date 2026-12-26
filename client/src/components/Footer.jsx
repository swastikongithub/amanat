import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useMe } from '../lib/session.js'

const LINKS = [['/pgs', 'foot.all'], ['/compare', 'nav.compare'], ['/pgs/new', 'foot.add'], ['/how', 'nav.how'], ['/owners', 'foot.claim'], ['/help', 'foot.help'], ['/privacy', 'foot.legal']]

export function Footer() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const links = [...LINKS, ...(me?.owner ? [['/owner', 'nav.yourPg']] : []), ...(me?.ratings ? [['/me/reviews', 'reviews.write']] : [])]
  return <footer className="foot"><nav aria-label={t('nav.more')}>{links.map(([to, key]) => <Link key={to} to={to}>{t(key)}</Link>)}</nav><p><a href="https://www.openstreetmap.org/copyright">{t('foot.source')}</a></p></footer>
}
