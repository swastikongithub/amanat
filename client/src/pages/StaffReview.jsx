import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Check, Decision, Facts, Told, useCheck } from '../components/Check.jsx'
import { Night } from '../components/Night.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { showDay } from '../lib/format.js'

function ReviewView({ base, data: r }) {
  const { t } = useTranslation()
  const save = useCheck(base)
  const names = t('reviews.parts', { returnObjects: true })
  const reported = r.status === 'passed' && r.reports.length > 0
  const choices = (about, kinds) => kinds.map((k) => [k, t(`check.${about}.${k}`)])
  const send = (path) => (decision, reason) => save.mutate({ path, body: { decision, reason } })
  const title = t(reported ? 'check.aboutReport' : r.status !== 'waiting' ? 'check.decided' : r.proven ? 'check.decision' : 'check.stayFirst')
  return (
    <div className="two mt-8">
      <div>
        <p className="max-w-[38em] whitespace-pre-line wrap-anywhere">{r.text}</p>
        <Facts rows={[...names.map((name, i) => [name, t('review.outOf', { n: r.scores[i] })]), [t('check.goesLive'), t(`check.when.${r.when}`)], [t('check.rules.proven'), t(r.proven ? 'check.yes' : 'check.notYet')]]} />
        {r.reports.length > 0 && <section className="mt-10"><h2>{t('check.reports')}</h2><ul className="mt-4">{r.reports.map((x, i) => <li key={i} className="li wrap-anywhere">{x.reason}<span className="s block">{showDay(x.at)}</span></li>)}</ul></section>}
      </div>
      <Night label={title}>
        {reported ? <Decision title={title} save={save} choices={choices('report', ['keep', 'remove'])} onSave={send('/report')} />
          : r.status !== 'waiting' ? <Told now title={title} text={t(`check.reviewDone.${r.status}`)} />
            : !r.proven ? <Told title={title} text={t('check.reviewStayFirst')}><Link className="btn mt-5 w-full" to={`/staff/stays/${r.stay}`}>{t('check.toStay')}</Link></Told>
              : <><Decision save={save} choices={choices('review', ['passed', 'refused'])} onSave={send('/decide')} /><p className="s mt-4">{t('check.badStays')}</p></>}
      </Night>
    </div>
  )
}

export default function StaffReview() {
  const { t } = useTranslation()
  const { id } = useParams()
  const base = `reviews/${id}`
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Check key={id} base={base} title={(pg) => t('check.reviewTitle', { pg })}>{(data) => <ReviewView base={base} data={data} />}</Check></StaffOnly>
}
