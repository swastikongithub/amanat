import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { onDeposit } from './StudentTabs.jsx'

export function PhoneBar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  return (
    <nav aria-label={t('nav.quick')} className="dock">
      <NavLink to="/pgs">{t('nav.find')}</NavLink>
      <Link to="/me" aria-current={onDeposit(pathname) ? 'page' : undefined}>{t('nav.deposit')}</Link>
    </nav>
  )
}
