import { useTranslation } from 'react-i18next'
import { Faq } from '../components/Faq.jsx'
import { Page } from '../components/Page.jsx'

export default function Help() {
  const { t } = useTranslation()
  return (
    <Page title={t('help.title')}>
      <h1>{t('help.title')}</h1>
      <div className="mt-8 max-w-160">
        <section><h2>{t('help.questions')}</h2><Faq items={t('help.faq', { returnObjects: true })} /></section>
        <section className="mt-18"><h2>{t('help.wrong')}</h2><p className="mt-2">{t('help.wrongText')}</p><p className="s mt-1">{t('help.notSet')}</p></section>
        <section className="mt-10"><h2>{t('help.officer')}</h2><p className="s mt-2">{t('help.notSet')}</p></section>
      </div>
    </Page>
  )
}
