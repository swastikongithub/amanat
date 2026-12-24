import { useTranslation } from 'react-i18next'
import { Page } from './Page.jsx'

// While something loads, the page is as tall as the screen. Otherwise the footer shows first and then jumps away.
export function LoadingPage({ title }) {
  const { t } = useTranslation()
  return <Page title={title} className="w page min-h-svh"><h1>{title}</h1><div role="status" aria-label={t('common.loading')} className="mt-8"><b className="sk h-5" /><b className="sk h-5" /><b className="sk h-5" /></div></Page>
}

// My deposit: its sky is there from the first moment, and the amount appears on it.
export function LoadingDeposit() {
  const { t } = useTranslation()
  return <Page title={t('deposit.title')} className=""><section className="now on-sky"><div className="sky" aria-hidden="true" /><div className="w now-in"><div className="now-top" role="status" aria-label={t('common.loading')}><h1>{t('deposit.title')}</h1></div></div></section></Page>
}
