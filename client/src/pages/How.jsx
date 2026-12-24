import { useTranslation } from 'react-i18next'
import { Page } from '../components/Page.jsx'
import { useMe } from '../lib/session.js'

export default function How() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  return (
    <Page title={t('how.title')}>
      <h1>{t('how.title')}</h1>
      {!me?.ratings && <p className="note mt-6 max-w-190">{t('how.soon')}</p>}
      <div className="mt-10 max-w-190">
        <section className="sec">
          <h2>{t('how.rating')}</h2>
          <p className="mt-3">{t('how.ratingText')}</p>
          <table className="t mt-5">
            <thead><tr><th scope="col" className="w-7/10">{t('how.got')}</th><th scope="col">{t('how.points')}</th></tr></thead>
            <tbody>{t('how.rows', { returnObjects: true }).map(([got, points]) => <tr key={got}><td>{got}</td><td>{points}</td></tr>)}</tbody>
          </table>
          <p className="mt-5">{t('how.average')}</p>
          <p className="mt-3">{t('how.few')}</p>
        </section>
        <section className="sec">
          <h2>{t('how.reviews')}</h2>
          <ul className="mt-3">{t('how.reviewRules', { returnObjects: true }).map((rule) => <li key={rule} className="li">{rule}</li>)}</ul>
        </section>
        <section className="sec"><h2>{t('how.owner')}</h2><p className="mt-3">{t('how.ownerText')}</p></section>
      </div>
    </Page>
  )
}
