import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Page } from '../components/Page.jsx'

export default function NotFound() {
  const { t } = useTranslation()
  return (
    <Page title={t('missing.title')} className="w pt-18 pb-30">
      <h1>{t('missing.title')}</h1>
      <p className="lead mt-3">{t('missing.text')}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link className="btn" to="/pgs">{t('nav.find')}</Link>
        <Link className="btn2 tall" to="/help">{t('missing.help')}</Link>
      </div>
    </Page>
  )
}
