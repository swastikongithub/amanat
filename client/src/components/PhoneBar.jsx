import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'

export function PhoneBar() {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('nav.quick')} className="dock">
      <NavLink to="/pgs">{t('nav.find')}</NavLink>
      <NavLink to="/compare">{t('nav.compare')}</NavLink>
    </nav>
  )
}
