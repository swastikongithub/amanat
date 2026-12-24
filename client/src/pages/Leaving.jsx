import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Message } from '../components/Message.jsx'
import { Page } from '../components/Page.jsx'
import { LockedNote } from '../components/ProofState.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { addDays, todayInIndia } from '../lib/days.js'
import { showDate } from '../lib/format.js'
import { DEFAULT_DAYS } from '../lib/moments.js'
import { useCase } from '../lib/stays.js'

function Plan({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const [day, setDay] = useState(c.leaveOn ?? '')
  const change = useCase(stay.id)
  const today = todayInIndia()
  const wrong = day && day < stay.movedIn
  const pick = (e) => { setDay(e.target.value); if (e.target.value >= stay.movedIn) change.mutate({ method: 'PUT', path: 'leave-on', body: { on: e.target.value } }) }
  const last = c.movedOutOn ?? c.leaveOn
  const due = c.dueOn ?? (last && addDays(last, stay.refundDays ?? DEFAULT_DAYS))
  const late = c.noticeBy && !c.noticeOn && c.noticeBy < today
  const show = (date) => (date ? showDate(date) : t('leaving.notPicked'))
  return (
    <Page title={t('leaving.title')}>
      <h1>{t('leaving.title')}</h1>
      <LockedNote stay={stay} />
      {c.movedOutOn && <p className="note mt-6" role="status">{t('leaving.gone', { date: showDate(c.movedOutOn) })}</p>}
      <div className="two mt-8">
        <div>
          <section className="sec">
            <h2>{t('leaving.pick')}</h2>
            <Field className="mt-5 max-w-80" label={t('leaving.when')} type="date" min={stay.movedIn} value={day} onChange={pick} disabled={!!c.movedOutOn} error={wrong ? t('leaving.badDate') : undefined} />
            {change.isError && <p role="alert" className="bad mt-2">{t('leaving.failed')}</p>}
            {c.noticeBy && !c.movedOutOn && (
              <p className="lead mt-5" aria-live="polite">
                {late ? t('leaving.tooLate', { date: showDate(c.noticeBy) }) : <><strong className="font-semibold">{t('leaving.tellBy', { date: showDate(c.noticeBy) })}</strong>{' '}{stay.noticeDays == null ? t('leaving.notAgreed') : t('leaving.agreed', { count: stay.noticeDays })}</>}
              </p>
            )}
          </section>
          <section className="sec">
            <h2>{t('leaving.tell')}</h2>
            <div className="mt-4">
              {c.noticeOn ? (
                <p className="note" role="status">
                  {t('leaving.given', { date: showDate(c.noticeOn) })}{' '}
                  {!c.movedOutOn && <Button className="lnk" busy={change.isPending} onClick={() => change.mutate({ method: 'DELETE', path: 'notice' })}>{t('leaving.undo')}</Button>}
                </p>
              ) : c.leaveOn && !c.movedOutOn ? <Message key={c.leaveOn} stay={stay} type="notice" /> : <p>{t('leaving.pickFirst')}</p>}
            </div>
          </section>
          <section className="sec pb-0">
            <h2>{t('leaving.lastDay')}</h2>
            <p className="mt-3">{t('leaving.lastDayText')}</p>
            <Link className="btn2 mt-4" to="/me/last-day">{t('leaving.open')}</Link>
          </section>
        </div>
        <aside className="side">
          <h3>{t('leaving.dates')}</h3>
          <dl className="kv mt-3">
            <dt>{t('leaving.noticeBy')}</dt><dd>{show(c.noticeBy)}</dd>
            <dt>{t('leaving.last')}</dt><dd>{show(last)}</dd>
            <dt>{t('leaving.due')}</dt><dd>{show(due)}</dd>
          </dl>
          <p className="s mt-4">{t('leaving.remind')}</p>
        </aside>
      </div>
    </Page>
  )
}

export default function Leaving() {
  const { t } = useTranslation()
  return <StudentOnly title={t('leaving.title')}>{() => <StayPage title={t('leaving.title')} failed={t('deposit.failed')}>{(stay) => <Plan key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
