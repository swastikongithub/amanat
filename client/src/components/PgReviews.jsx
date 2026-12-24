import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { api } from '../lib/api.js'
import { useMe } from '../lib/session.js'
import { Button } from './Button.jsx'
import { Field } from './Field.jsx'
import { Icon, Star } from './Icon.jsx'
import { Sheet } from './Sheet.jsx'

const signInFor = (pg, part) => `/signin?next=${encodeURIComponent(`/pgs/${pg.id}#${part}`)}`

function Report({ review, open, onClose }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  const send = useMutation({ mutationFn: () => api(`/reviews/${review.id}/report`, { method: 'POST', body: { reason: reason.trim() } }) })
  return (
    <Sheet title={t('reviews.report')} open={open} onClose={onClose}>
      {send.isSuccess ? <p className="note mt-5" role="status">{t('reviews.reported')}</p> : (
        <form className="mt-5 grid gap-4" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
          <Field label={t('reviews.why')} as="textarea" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} hint={t('reviews.whyHint')} />
          <div className="sheet-end">
            {send.isError && <p role="alert" className="err">{t('reviews.reportFailed')}</p>}
            <Button busy={send.isPending} notYet={!reason.trim() && t('reviews.whyFirst')}>{t('reviews.sendReport')}</Button>
          </div>
        </form>
      )}
    </Sheet>
  )
}

function Review({ review: r, pg }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [reporting, setReporting] = useState(false)
  const vote = useMutation({ mutationFn: () => api(`/reviews/${r.id}/vote`, { method: 'POST' }), onSuccess: () => client.invalidateQueries({ queryKey: ['pg', pg.id] }) })
  return (
    <li className="border-t border-line py-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="fig"><Star />{r.average.toFixed(1)}</p>
        <p className="s">{r.left ? t('reviews.stayed', { count: r.months, year: r.left }) : t('reviews.livesThere')}</p>
      </div>
      <p className="mt-2 max-w-[40em] whitespace-pre-line wrap-anywhere">{r.text}</p>
      <p className="s mt-3 flex gap-2"><Icon name="check" className="mt-px text-act" /><span>{t('reviews.proofChecked', { proof: r.proof.map((p) => t(`reviews.proof.${p}`)).join(t('reviews.and')) })}</span></p>
      {r.reply && <div className="note mt-4"><p className="font-semibold">{t('reviews.reply')}</p><p className="whitespace-pre-line wrap-anywhere">{r.reply}</p></div>}
      <div className="mt-1 flex gap-6">
        <Button className="lnk s" aria-pressed={r.voted} busy={vote.isPending} onClick={() => (me?.user ? vote.mutate() : navigate(signInFor(pg, 'reviews')))}>{t('reviews.helpful', { count: r.helpful })}</Button>
        <button className="lnk s" onClick={() => setReporting(true)}>{t('reviews.reportShort')}</button>
      </div>
      {vote.isError && <p role="alert" className="bad mt-1">{t(vote.error.code === 'own_review' ? 'reviews.own' : 'settings.failed')}</p>}
      <Report review={r} open={reporting} onClose={() => setReporting(false)} />
    </li>
  )
}

export function PgReviews({ pg }) {
  const { t } = useTranslation()
  const { score, count, parts, list } = pg.reviews
  const names = t('reviews.parts', { returnObjects: true })
  return (
    <section className="sec" id="reviews">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><h2>{t('pg.reviews')}</h2><Link className="btn2" to={`/pgs/${pg.id}/review`}>{t('reviews.write')}</Link></div>
      <p className="lead mt-3">{score ? t('reviews.lead', { score: score.toFixed(1), count }) : count ? t('reviews.fewLead', { count }) : t('reviews.none')}</p>
      {parts && (
        <ul className="cat mt-6">
          {parts.map((v, i) => <li key={names[i]}><span>{names[i]}</span><b aria-hidden="true"><i style={{ width: `${v * 20}%` }} /></b><span className="text-right font-semibold">{v.toFixed(1)}</span></li>)}
        </ul>
      )}
      {list.length > 0 && <ul className="mt-8">{list.map((r) => <Review key={r.id} review={r} pg={pg} />)}</ul>}
    </section>
  )
}

export function PgQuestions({ pg }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const [text, setText] = useState('')
  const [asked, setAsked] = useState(false)
  const send = useMutation({ mutationFn: () => api(`/pgs/${pg.id}/questions`, { method: 'POST', body: { text: text.trim() } }), onSuccess: () => { setText(''); setAsked(false) } })
  const short = text.trim().length < 5
  return (
    <section className="sec pb-0" id="questions">
      <h2>{t('ask.title')}</h2>
      <p className="mt-3">{t('ask.lead')}</p>
      <dl>{pg.questions.map((q) => <div key={q.id} className="mt-6"><dt className="font-semibold wrap-anywhere">{q.text}</dt>{q.answers.map((a, i) => <dd key={i} className="mt-1 max-w-[40em] whitespace-pre-line wrap-anywhere">{a}</dd>)}</div>)}</dl>
      {me && !me.user ? <Link className="btn2 mt-6" to={signInFor(pg, 'questions')}>{t('ask.signIn')}</Link> : (
        <form className="mt-6 flex flex-wrap items-end gap-3" noValidate onSubmit={(e) => { e.preventDefault(); setAsked(true); if (!short) send.mutate() }}>
          <Field className="flex-[1_1_320px]" label={t('ask.yours')} maxLength={300} placeholder={t('ask.example')} value={text} onChange={(e) => setText(e.target.value)} />
          <Button className="btn2" busy={send.isPending}>{t('ask.send')}</Button>
        </form>
      )}
      {asked && short && <p role="alert" className="bad mt-3">{t('ask.short')}</p>}
      {send.isSuccess && !asked && <p role="status" className="note mt-4">{t('ask.sent')}</p>}
      {send.isError && <p role="alert" className="bad mt-3">{t(send.error.status === 429 ? 'common.tooMany' : 'ask.failed')}</p>}
    </section>
  )
}
