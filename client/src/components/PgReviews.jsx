import { useMutation, useQueryClient } from '@tanstack/react-query'
import { memo, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { api } from '../lib/api.js'
import { useMe } from '../lib/session.js'
import { Button } from './Button.jsx'
import { Field } from './Field.jsx'
import { Icon, Star } from './Icon.jsx'
import { Sheet } from './Sheet.jsx'

export const signInFor = (pg, part) => `/signin?next=${encodeURIComponent(`/pgs/${pg.id}#${part}`)}`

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

function Review({ review: r, pg, ref }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [reporting, setReporting] = useState(false)
  const vote = useMutation({ mutationFn: () => api(`/reviews/${r.id}/vote`, { method: 'POST' }), onSuccess: () => client.invalidateQueries({ queryKey: ['pg', pg.id] }) })
  return (
    <li ref={ref} tabIndex={-1}>
      <p className="flex flex-wrap items-center gap-x-2"><Star /><b>{r.average.toFixed(1)}</b><span className="s">{r.left ? t('reviews.stayed', { count: r.months, year: r.left }) : t('reviews.livesThere')}</span></p>
      <p className="mt-2 whitespace-pre-line wrap-anywhere">{r.text}</p>
      <p className="s mt-2 flex gap-2"><Icon name="check" className="proof" /><span>{t('reviews.proofChecked', { proof: r.proof.map((p) => t(`reviews.proof.${p}`)).join(t('reviews.and')) })}</span></p>
      {r.reply && <div className="note mt-3"><b>{t('reviews.reply')}</b><p className="whitespace-pre-line wrap-anywhere">{r.reply}</p></div>}
      <div className="flex gap-6">
        <Button className="lnk s" aria-pressed={r.voted} busy={vote.isPending} onClick={() => (me?.user ? vote.mutate() : navigate(signInFor(pg, 'reviews')))}>{t('reviews.helpful', { count: r.helpful })}</Button>
        <button type="button" className="lnk s" aria-haspopup="dialog" onClick={() => setReporting(true)}>{t('reviews.reportShort')}</button>
      </div>
      {vote.isError && <p role="alert" className="bad">{t(vote.error.code === 'own_review' ? 'reviews.own' : 'settings.failed')}</p>}
      <Report review={r} open={reporting} onClose={() => setReporting(false)} />
    </li>
  )
}

const FIRST = 2 // reviews that everyone sees. The rest opens below them

export const PgReviews = memo(function PgReviews({ pg }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const third = useRef(null)
  const { score, count, parts, list } = pg.reviews
  const names = t('reviews.parts', { returnObjects: true })
  // The button goes, so the focus moves on to the first review that came.
  useEffect(() => { if (all) third.current?.focus({ preventScroll: true }) }, [all])
  return (
    <section className="sec" id="reviews" tabIndex={-1} aria-label={t('pg.reviews')}>
      <h2>{t('pg.reviews')}</h2>
      {score ? <p className="pg-score"><b className="text-number">{score.toFixed(1)}</b><span className="pg-about-it">{t('reviews.lead', { count })}</span></p>
        : <p className="pg-about-it mt-3">{count ? t('reviews.fewLead', { count }) : t('reviews.none')}</p>}
      {parts && (
        <ul className="cat">
          {parts.map((v, i) => <li key={names[i]}><span>{names[i]}</span><i style={{ '--part': `${v * 20}%` }} /><b>{v.toFixed(1)}</b></li>)}
        </ul>
      )}
      {list.length > 0 && <ul className="voices">{(all ? list : list.slice(0, FIRST)).map((r, i) => <Review key={r.id} ref={i === FIRST ? third : undefined} review={r} pg={pg} />)}</ul>}
      <div className="mt-3 flex flex-wrap gap-x-7">
        {list.length > FIRST && !all && <button type="button" className="lnk" onClick={() => setAll(true)}>{t('reviews.all', { count: list.length })}</button>}
        <Link className="lnk" to={`/pgs/${pg.id}/review`}>{t('reviews.write')}</Link>
      </div>
    </section>
  )
})
