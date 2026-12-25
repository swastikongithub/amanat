import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Field } from '../components/Field.jsx'
import { Message } from '../components/Message.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { LockedNote } from '../components/ProofState.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { addDays, todayInIndia } from '../lib/days.js'
import { showDate } from '../lib/format.js'
import { DEFAULT_DAYS } from '../lib/moments.js'
import { useMe } from '../lib/session.js'
import { useCase } from '../lib/stays.js'

function Plan({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const { data: { rules } } = useMe()
  const [day, setDay] = useState(c.leaveOn ?? '')
  const change = useCase(stay.id)
  const today = todayInIndia()
  const wrong = day && day < stay.movedIn
  const pick = (e) => { setDay(e.target.value); if (e.target.value >= stay.movedIn) change.mutate({ method: 'PUT', path: 'leave-on', body: { on: e.target.value } }) }
  const last = c.movedOutOn ?? c.leaveOn
  const due = c.dueOn ?? (last && addDays(last, stay.refundDays ?? DEFAULT_DAYS))
  const late = c.noticeBy && !c.noticeOn && c.noticeBy < today
  const dates = [[t('leaving.noticeBy'), c.noticeBy], [t('leaving.last'), last], [t('leaving.due'), due]]
  return (
    <Page title={t('leaving.title')}>
      <div className="two split">
        <div>
          <h1>{t('leaving.title')}</h1>
          {c.movedOutOn && <p className="lead mt-2" role="status">{t('leaving.gone', { date: showDate(c.movedOutOn) })}</p>}
          <LockedNote stay={stay} />
          <section className="mt-8">
            <h2>{t('leaving.pick')}</h2>
            <Field className="mt-4 sm:max-w-80" label={t('leaving.when')} type="date" min={stay.movedIn} value={day} onChange={pick} disabled={!!c.movedOutOn} error={wrong ? t('leaving.badDate') : undefined} />
            {change.isError && <p role="alert" className="bad mt-2">{t('leaving.failed')}</p>}
            {c.noticeBy && !c.movedOutOn && (
              <p className="notice mt-5" aria-live="polite">
                {late ? t('leaving.tooLate', { date: showDate(c.noticeBy) }) : <><strong className="block font-semibold">{t('leaving.tellBy', { date: showDate(c.noticeBy) })}</strong>{stay.noticeDays == null ? t('leaving.notAgreed') : t('leaving.agreed', { count: stay.noticeDays })}</>}
              </p>
            )}
          </section>
          <section className="part">
            <h2>{t('leaving.tell')}</h2>
            <div className="mt-3">
              {c.noticeOn ? (
                <>
                  <p role="status">{t('leaving.given', { date: showDate(c.noticeOn) })}</p>
                  {!c.movedOutOn && <Pane className="mt-4" busy={change.isPending} onClick={() => change.mutate({ method: 'DELETE', path: 'notice' })}>{t('leaving.undo')}</Pane>}
                </>
              ) : c.leaveOn && !c.movedOutOn ? <Message key={c.leaveOn} stay={stay} type="notice" /> : <p className="lead">{t('leaving.pickFirst')}</p>}
            </div>
          </section>
          <section className="part">
            <h2>{t('leaving.lastDay')}</h2>
            <p className="lead">{t('leaving.lastDayText')}</p>
            <Pane className="mt-4" arrow="next" to="/me/last-day">{t('leaving.open')}</Pane>
          </section>
        </div>
        <Night label={t('leaving.dates')}>
          <h2 className="text-part">{t('leaving.dates')}</h2>
          <dl className="facts-of mt-2">{dates.map(([name, date]) => <div key={name}><dt>{name}</dt><dd>{date ? showDate(date) : t('leaving.notPicked')}</dd></div>)}</dl>
          <p className="s mt-3">{t('leaving.remind', { count: rules.daysBefore })}</p>
        </Night>
      </div>
    </Page>
  )
}

export default function Leaving() {
  const { t } = useTranslation()
  return <StudentOnly title={t('leaving.title')}>{() => <StayPage title={t('leaving.title')} failed={t('deposit.failed')}>{(stay) => <Plan key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
