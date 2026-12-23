import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Field } from '../components/Field.jsx'
import { Star } from '../components/Icon.jsx'
import { OwnerOnly } from '../components/OwnerOnly.jsx'
import { Page } from '../components/Page.jsx'
import { hasCounts } from '../components/PgRecord.jsx'
import { RecordBar, RecordLegend } from '../components/Record.jsx'
import { daysBetween, todayInIndia } from '../lib/days.js'
import { inr, showDate } from '../lib/format.js'
import { useOwnerSend } from '../lib/owner.js'

export function caseTitle(c, t) {
  if (c.result === 'refunded_full') return t(c.onTime ? 'myPg.case.onTime' : 'myPg.case.late', { amount: inr(c.returned) })
  return t(c.result === 'refunded_part' ? 'myPg.case.part' : 'myPg.case.nothing', { amount: inr(c.owed - c.returned) })
}

// A case that still needs a first answer from the owner.
const waits = (c) => c.canReply && !c.replies.length && ['owner_notified', 'in_review'].includes(c.state)

function CaseRow({ c }) {
  const { t } = useTranslation()
  const action = t(waits(c) ? 'myPg.reply' : 'myPg.see')
  const left = c.replyBy ? daysBetween(todayInIndia(), c.replyBy) : 0
  const note = c.state === 'owner_notified' ? (left > 0 ? t('myPg.replyBy', { date: showDate(c.replyBy), count: left }) : t('myPg.replyToday'))
    : c.appealing ? t('myPg.appealing') : c.state === 'in_review' ? t(c.replies.length ? 'myPg.reading' : 'myPg.canStill') : t(`myPg.states.${c.state}`)
  return (
    <li className="file">
      <div><h3>{caseTitle(c, t)}</h3><p className="s">{note}</p></div>
      <Link className="btn2" to={`/owner/cases/${c.id}`} aria-label={`${action}: ${caseTitle(c, t)}`}>{action}</Link>
    </li>
  )
}

function StayRow({ stay }) {
  const { t } = useTranslation()
  const send = useOwnerSend()
  const answer = (lived) => () => send.mutate({ path: `/stays/${stay.id}/answer`, body: { lived } })
  const title = stay.movedOut ? t('myPg.livedFromTo', { from: showDate(stay.movedIn), to: showDate(stay.movedOut) }) : t('myPg.livedFrom', { from: showDate(stay.movedIn) })
  return (
    <li className="file">
      <div><h3>{title}</h3><p className="s">{stay.room && t('myPg.room', { room: stay.room })} {t('myPg.asked')}</p></div>
      <div className="flex gap-2" role="group" aria-label={title}>
        <button className="btn2" disabled={send.isPending} onClick={answer(true)}>{t('myPg.yes')}</button>
        <button className="btn2" disabled={send.isPending} onClick={answer(false)}>{t('myPg.no')}</button>
      </div>
      {send.isError && <p role="alert" className="bad w-full">{t('settings.failed')}</p>}
    </li>
  )
}

// Words that everyone will read. A checker reads them first.
function Say({ path, label, button, old }) {
  const { t } = useTranslation()
  const [text, setText] = useState(old?.text ?? '')
  const send = useOwnerSend()
  const changed = text.trim() !== (old?.text ?? '')
  return (
    <form className="mt-4 max-w-146" onSubmit={(e) => { e.preventDefault(); send.mutate({ path, body: { text: text.trim() } }) }}>
      {old?.status === 'refused' && <p className="err mb-4 wrap-anywhere">{t('myPg.wordsRefused')} {t('myReviews.reason', { reason: old.reason })}</p>}
      <Field label={label} as="textarea" maxLength={600} hint={t('myPg.sayHint')} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn2 mt-3" disabled={text.trim().length < 10 || !changed || send.isPending}>{button}</button>
      {old && old.status !== 'refused' && !changed && <p className="s mt-3" role="status">{t(`myPg.words.${old.status}`)}</p>}
      {send.isError && <p role="alert" className="bad mt-3">{t('settings.failed')}</p>}
    </form>
  )
}

function ReviewRow({ review: r }) {
  const { t } = useTranslation()
  const said = r.reply && r.reply.status !== 'refused'
  return (
    <li className="border-t border-line py-5">
      <h3 className="flex items-center gap-2"><Star />{t('review.outOf', { n: r.average.toFixed(1) })}</h3>
      <p className="mt-1 max-w-[40em] whitespace-pre-line wrap-anywhere">{r.text}</p>
      {said ? <div className="msg mt-4 max-w-146"><p className="font-semibold">{t('reviews.reply')}</p><p className="whitespace-pre-line wrap-anywhere">{r.reply.text}</p><p className="s mt-1">{t(`myPg.words.${r.reply.status}`)}</p></div>
        : <Say path={`/reviews/${r.id}/reply`} label={t('myPg.yourReply')} button={t('myPg.post')} old={r.reply} />}
    </li>
  )
}

function PgView({ pg }) {
  const { t } = useTranslation()
  const { record } = pg
  const [open, rest] = [pg.cases.filter(waits), pg.cases.filter((c) => !waits(c))]
  const [fresh, answered] = [pg.reviews.filter((r) => !r.reply || r.reply.status === 'refused'), pg.reviews.filter((r) => r.reply && r.reply.status !== 'refused')]
  const count = open.length + pg.stays.length + fresh.length
  return (
    <>
      <p className="mt-2" aria-live="polite">{count ? t('myPg.count', { count }) : t('myPg.nothing')}</p>
      {count > 0 && (
        <section className="mt-8">
          <h2>{t('myPg.waiting')}</h2>
          <ul className="mt-4 border-b border-line">
            {open.map((c) => <CaseRow key={c.id} c={c} />)}
            {pg.stays.map((s) => <StayRow key={s.id} stay={s} />)}
            {fresh.map((r) => <ReviewRow key={r.id} review={r} />)}
          </ul>
        </section>
      )}
      {record && (
        <div className="two mt-14">
          <section>
            <h2>{t('myPg.students')}</h2>
            {hasCounts(record) ? (
              <>
                <p className="lead mt-3">{t('record.lead', { full: record.full, count: record.cases })}</p>
                <div className="mt-5"><RecordBar record={record} big /></div>
                <RecordLegend record={record} />
              </>
            ) : <p className="lead mt-3">{t(record.tier === 'few' ? 'record.few' : 'myPg.noRecord')}</p>}
            <h3 className="mt-10">{t('myPg.says')}</h3>
            <p className="mt-1">{t('myPg.saysText')}</p>
            <Say path={`/pgs/${pg.id}/says`} label={t('myPg.yourWords')} button={t('myPg.save')} old={pg.says} />
          </section>
          <aside className="side">
            <h3>{t('myPg.raise')}</h3>
            <p className="mt-1">{pg.better != null ? t('myPg.better', { count: record.none, from: record.rating.toFixed(1), to: pg.better.toFixed(1) }) : t('myPg.payLate')}</p>
          </aside>
        </div>
      )}
      {rest.length + answered.length > 0 && (
        <section className="mt-14">
          <h2>{t('myPg.earlier')}</h2>
          <ul className="mt-4 border-b border-line">{rest.map((c) => <CaseRow key={c.id} c={c} />)}{answered.map((r) => <ReviewRow key={r.id} review={r} />)}</ul>
        </section>
      )}
    </>
  )
}

function Home({ pgs }) {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const pg = pgs.find((p) => p.id === params.get('pg')) ?? pgs[0]
  return (
    <Page title={pg.name}>
      <h1 className="wrap-anywhere">{pg.name}</h1>
      {pgs.length > 1 && (
        <div className="tabs mt-4 border-b border-line" role="group" aria-label={t('myPg.yours')}>
          {pgs.map((p) => <button key={p.id} className="tab" aria-pressed={p.id === pg.id} onClick={() => setParams({ pg: p.id }, { replace: true })}>{p.name}</button>)}
        </div>
      )}
      <PgView key={pg.id} pg={pg} />
    </Page>
  )
}

export default function MyPg() {
  const { t } = useTranslation()
  return <OwnerOnly title={t('nav.yourPg')}>{(pgs) => <Home pgs={pgs} />}</OwnerOnly>
}
