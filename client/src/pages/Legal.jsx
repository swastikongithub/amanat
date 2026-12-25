import { useTranslation } from 'react-i18next'
import { Page } from '../components/Page.jsx'

export default function Legal() {
  const { t } = useTranslation()
  const list = (key) => <ul className="mt-3">{t(key, { returnObjects: true }).map((text) => <li key={text} className="li">{text}</li>)}</ul>
  return (
    <Page title={t('legal.title')}>
      <h1>{t('legal.title')}</h1>
      <p className="lead mt-3">{t('legal.draft')}</p>
      <div className="text mt-10 max-w-160">
        <section className="sec">
          <h2>{t('legal.keep')}</h2>
          <table className="t stack mt-4">
            <thead><tr>{['what', 'why', 'long'].map((k) => <th key={k} scope="col">{t(`legal.${k}`)}</th>)}</tr></thead>
            <tbody>
              {t('legal.rows', { returnObjects: true }).map(([what, why, long]) => <tr key={what}><th scope="row">{what}</th><td>{why}</td><td>{long}</td></tr>)}
            </tbody>
          </table>
        </section>
        <section className="sec"><h2>{t('legal.never')}</h2>{list('legal.neverList')}</section>
        <section className="sec"><h2>{t('legal.rules')}</h2>{list('legal.ruleList')}</section>
      </div>
    </Page>
  )
}
