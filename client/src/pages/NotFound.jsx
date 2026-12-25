import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { Page } from '../components/Page.jsx'
import { State } from '../components/State.jsx'

export default function NotFound() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  return (
    <Page title={t('missing.title')}>
      {/* Staff pages have no skies. */}
      <State as="h1" small={pathname.startsWith('/staff')} title={t('missing.title')} text={t('missing.text')}>
        <Link className="btn" to="/pgs">{t('nav.find')}</Link>
        <Link className="btn2" to="/help">{t('missing.help')}</Link>
      </State>
    </Page>
  )
}
