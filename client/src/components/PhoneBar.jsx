import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { lastSearch } from '../lib/pgList.js'
import { Icon } from './Icon.jsx'
import { onDeposit } from './StudentTabs.jsx'

export function PhoneBar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  // Find a PG opens with the choices that were made there.
  const links = [
    [`/pgs${lastSearch.use()}`, 'home', 'nav.find', 'find', /^\/pgs(\/|$)/.test(pathname)],
    ['/me', 'lights', 'nav.deposit', 'deposit', onDeposit(pathname)],
    ['/help', 'help', 'foot.help', undefined, pathname === '/help'],
  ]
  return (
    <nav aria-label={t('nav.quick')} className="dock">
      {links.map(([to, icon, key, tour, here]) => <Link key={icon} to={to} data-tour={tour} aria-current={here ? 'page' : undefined}><Icon name={icon} />{t(key)}</Link>)}
    </nav>
  )
}
