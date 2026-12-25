import { useMutation, useQueryClient } from '@tanstack/react-query'
import { memo, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { api } from '../lib/api.js'
import { useMe } from '../lib/session.js'
import { Button } from './Button.jsx'
import { Field } from './Field.jsx'
import { Pane } from './Pane.jsx'
import { Sheet } from './Sheet.jsx'

export const signInFor = (pg, part) => `/signin?next=${encodeURIComponent(`/pgs/${pg.id}#${part}`)}`

// "Stayed 10 months, left in 2026"
export const stayedOf = (t, { left, months }) => (left ? t('reviews.stayed', { count: months, year: left }) : t('reviews.livesThere'))

function Report({ review, open, onClose }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  const send = useMutation({ mutationFn: () => api(`/reviews/${review.id}/report`, { method: 'POST', body: { reason: reason.trim() } }) })
  return (
    <Sheet title={t('reviews.report')} open={open} onClose={onClose}>
      {send.isSuccess ? <p className="mt-5" role="status">{t('reviews.reported')}</p> : (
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

function Review({ review: r, pg, ref }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [reporting, setReporting] = useState(false)
  const vote = useMutation({ mutationFn: () => api(`/reviews/${r.id}/vote`, { method: 'POST' }), onSuccess: () => client.invalidateQueries({ queryKey: ['pg', pg.id] }) })
  return (
    <li ref={ref} tabIndex={-1}>
      <p><b>{t('reviews.of', { score: r.average.toFixed(1) })}</b> <span className="s">{stayedOf(t, r)}</span></p>
      <p className="mt-2 whitespace-pre-line wrap-anywhere">{r.text}</p>
      <p className="s mt-2">{t('reviews.proofChecked', { proof: r.proof.map((p) => t(`reviews.proof.${p}`)).join(t('reviews.and')) })}</p>
      {r.reply && <div className="pg-reply"><b>{t('reviews.reply')}</b><p className="whitespace-pre-line wrap-anywhere">{r.reply}</p></div>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Pane aria-pressed={r.voted} busy={vote.isPending} onClick={() => (me?.user ? vote.mutate() : navigate(signInFor(pg, 'reviews')))}>{t('reviews.helpful', { count: r.helpful })}</Pane>
        <Pane aria-haspopup="dialog" onClick={() => setReporting(true)}>{t('reviews.reportShort')}</Pane>
      </div>
      {vote.isError && <p role="alert" className="bad">{t(vote.error.code === 'own_review' ? 'reviews.own' : 'settings.failed')}</p>}
      <Report review={r} open={reporting} onClose={() => setReporting(false)} />
    </li>
  )
}

// The average of all reviews, and the five things that students score, each as a number with its word.
export function Scores({ reviews: { score, count, parts } }) {
  const { t } = useTranslation()
  const names = t('reviews.parts', { returnObjects: true })
  return (
    <>
      {score ? <p className="pg-score"><b className="text-number">{score.toFixed(1)}</b><span className="pg-about-it">{t('reviews.lead', { count })}</span></p>
        : <p className="pg-about-it mt-3">{count ? t('reviews.fewLead', { count }) : t('reviews.none')}</p>}
      {parts && <ul className="pg-parts">{parts.map((v, i) => <li key={names[i]}><b>{v.toFixed(1)}</b><span>{names[i]}</span></li>)}</ul>}
    </>
  )
}

export const WriteReview = ({ pg }) => { const { t } = useTranslation(); return <Pane arrow="next" to={`/pgs/${pg.id}/review`}>{t('reviews.write')}</Pane> }

// third: gets the focus when the button that showed the others has gone.
export const ReviewList = ({ pg, list, third }) => <ul className="voices">{list.map((r, i) => <Review key={r.id} ref={i === FIRST ? third : undefined} review={r} pg={pg} />)}</ul>

const FIRST = 2 // reviews that everyone sees. The rest opens below them

export const PgReviews = memo(function PgReviews({ pg }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const third = useRef(null)
  const { list } = pg.reviews
  // The button goes, so the focus moves on to the first review that came.
  useEffect(() => { if (all) third.current?.focus({ preventScroll: true }) }, [all])
  return (
    <section className="sec" id="reviews" tabIndex={-1} aria-label={t('pg.reviews')}>
      <h2>{t('pg.reviews')}</h2>
      <Scores reviews={pg.reviews} />
      {list.length > 0 && <ReviewList pg={pg} list={all ? list : list.slice(0, FIRST)} third={third} />}
      <div className="mt-6 flex flex-wrap gap-3">
        {list.length > FIRST && !all && <Pane arrow="down" onClick={() => setAll(true)}>{t('reviews.all', { count: list.length })}</Pane>}
        <WriteReview pg={pg} />
      </div>
    </section>
  )
})
