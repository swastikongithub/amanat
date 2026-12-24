import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Check, Decision, Facts, useCheck } from '../components/Check.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { showDay } from '../lib/format.js'

function ReviewView({ base, data: r }) {
  const { t } = useTranslation()
  const save = useCheck(base)
  const names = t('reviews.parts', { returnObjects: true })
  const reported = r.status === 'passed' && r.reports.length > 0
  return (
    <div className="two mt-8">
      <div>
        <p className="lead whitespace-pre-line wrap-anywhere">{r.text}</p>
        <Facts rows={[...names.map((name, i) => [name, t('review.outOf', { n: r.scores[i] })]), [t('check.goesLive'), t(`review.when.${r.when}`)], [t('check.rules.proven'), t(r.proven ? 'check.yes' : 'check.notYet')]]} />
        {r.reports.length > 0 && <section className="mt-10"><h2>{t('check.reports')}</h2><ul className="mt-4">{r.reports.map((x, i) => <li key={i} className="li wrap-anywhere">{x.reason}<span className="s block">{showDay(x.at)}</span></li>)}</ul></section>}
      </div>
      <aside className="side">
        {reported ? <Decision name="report" title={t('check.aboutReport')} save={save} choices={['keep', 'remove'].map((k) => [k, t(`check.report.${k}`)])} onSave={(decision, reason) => save.mutate({ path: '/report', body: { decision, reason } })} />
          : r.status !== 'waiting' ? <><h2 className="text-part">{t('check.decided')}</h2><p className="mt-1" role="status">{t(`check.reviewDone.${r.status}`)}</p></>
            : !r.proven ? <><h2 className="text-part">{t('check.stayFirst')}</h2><p className="mt-1">{t('check.reviewStayFirst')}</p><Link className="btn mt-4 w-full" to={`/staff/stays/${r.stay}`}>{t('check.toStay')}</Link></>
              : <><Decision name="review" save={save} choices={['passed', 'refused'].map((k) => [k, t(`check.review.${k}`)])} onSave={(decision, reason) => save.mutate({ path: '/decide', body: { decision, reason } })} /><p className="s mt-4">{t('check.badStays')}</p></>}
      </aside>
    </div>
  )
}

export default function StaffReview() {
  const { t } = useTranslation()
  const { id } = useParams()
  const base = `reviews/${id}`
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Check key={id} base={base} title={(pg) => t('check.reviewTitle', { pg })}>{(data) => <ReviewView base={base} data={data} />}</Check></StaffOnly>
}
