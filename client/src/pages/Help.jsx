import { useTranslation } from 'react-i18next'
import { Faq } from '../components/Faq.jsx'
import { Page } from '../components/Page.jsx'

export default function Help() {
  const { t } = useTranslation()
  return (
    <Page title={t('help.title')}>
      <h1>{t('help.title')}</h1>
      <div className="two mt-8">
        <section><h2>{t('help.questions')}</h2><Faq items={t('help.faq', { returnObjects: true })} /></section>
        <aside className="side">
          <h3>{t('help.wrong')}</h3><p className="mt-1">{t('help.wrongText')}</p><p className="s mt-1">{t('help.notSet')}</p>
          <h3 className="mt-6">{t('help.officer')}</h3><p className="s mt-1">{t('help.notSet')}</p>
        </aside>
      </div>
    </Page>
  )
}
