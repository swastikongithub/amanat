import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { ErrorSummary, Field } from '../components/Field.jsx'
import { Icon, Star } from '../components/Icon.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
import { AskOwner } from '../components/ProofState.jsx'
import { Problem } from '../components/Problem.jsx'
import { SaveRent } from '../components/SaveRent.jsx'
import { LoadingPage, useLoading } from '../components/Loading.jsx'
import { StudentOnly } from '../components/StudentOnly.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { api } from '../lib/api.js'
import { monthsBetween, todayInIndia } from '../lib/days.js'
import { showDate, showMonth } from '../lib/format.js'
import { chooseRecord } from '../lib/record.js'
import { averageOf, useChangeReview, useMyReviews } from '../lib/reviews.js'
import { useMe } from '../lib/session.js'
import { MONTHS_NEEDED, hasPaper, isAmount, toPaise, useStays, withProof } from '../lib/stays.js'
import { stored } from '../lib/stored.js'
import { useUpload } from '../lib/upload.js'
import NotFound from './NotFound.jsx'

const EMPTY = { scores: [0, 0, 0, 0, 0], text: '' }
// Kept in this tab, one for each PG, so that a reload does not lose what they wrote.
const drafts = stored('amanat.review', {}, 'sessionStorage')

function Stars({ name, value, onChange, id }) {
  const { t } = useTranslation()
  const group = useId()
  return (
    <div className="rate" role="radiogroup" aria-label={name}>
      <span>{name}</span>
      <span>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="star">
            <input id={n === 1 ? id : undefined} className="sr-only" type="radio" name={group} checked={value === n} onChange={() => onChange(n)} aria-label={t('review.outOf', { n })} />
            <Star className="" fill={value >= n ? 'var(--ink)' : 'none'} />
          </label>
        ))}
      </span>
    </div>
  )
}

// Someone without a record here first says when they stayed. That starts their record.
function StayForm({ pg }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const today = todayInIndia()
  const [form, setForm] = useState({ from: '', to: '', still: false, deposit: '' })
  const [attempt, setAttempt] = useState(0)
  const set = (part) => setForm({ ...form, ...part })
  const errors = attempt ? {
    ...((!form.from || form.from > today) && { from: t('review.badFrom') }),
    ...(!form.still && (!form.to || form.to > today || form.to < form.from) && { to: t('review.badTo') }),
    ...(!isAmount(form.deposit) && { deposit: t('review.badDeposit') }),
  } : {}
  const save = useMutation({
    mutationFn: async () => {
      const { id } = await api('/stays', { method: 'POST', body: { building: pg.id, movedIn: form.from } })
      await api(`/stays/${id}`, { method: 'PATCH', body: { deposit: toPaise(form.deposit), step: 5, finished: true } })
      if (!form.still) await api(`/stays/${id}/moved-out`, { method: 'PUT', body: { on: form.to } })
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['stays'] }),
  })
  const good = form.from && form.from <= today && (form.still || (form.to && form.to <= today && form.to >= form.from)) && isAmount(form.deposit)
  return (
    <form className="max-w-190" noValidate onSubmit={(e) => { e.preventDefault(); setAttempt(attempt + 1); if (good) save.mutate() }}>
      <ErrorSummary title={t('review.missing')} errors={errors} attempt={attempt} />
      <section className="sec">
        <h2>{t('review.stay')}</h2>
        <div className="g2 mt-5">
          <Field id="from" type="date" max={today} label={t('review.from')} value={form.from} error={errors.from} onChange={(e) => set({ from: e.target.value })} />
          <Field id="to" type="date" min={form.from} max={today} disabled={form.still} label={t('review.to')} value={form.still ? '' : form.to} error={errors.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        <label className="tick mt-2"><input className="ck" type="checkbox" checked={form.still} onChange={(e) => set({ still: e.target.checked })} /><span>{t('review.still')}</span></label>
        <Field id="deposit" className="mt-3 max-w-90" as={Money} label={t('review.deposit')} hint={t('review.depositHint')} value={form.deposit} error={errors.deposit} onChange={(e) => set({ deposit: e.target.value })} />
        {save.isError && <p role="alert" className="err mt-4">{t('review.stayFailed')}</p>}
        <Button className="btn mt-6" busy={save.isPending}>{t('review.next')}</Button>
      </section>
    </form>
  )
}

function Proof({ stay }) {
  const { t } = useTranslation()
  const upload = useUpload(stay.id)
  const saved = withProof(stay)
  const open = monthsBetween(stay.movedIn, stay.case.movedOutOn ?? todayInIndia()).filter((m) => !saved.some((p) => p.month === m))
  const [month, setMonth] = useState('')
  const [sheet, setSheet] = useState(false)
  const chosen = open.includes(month) ? month : open[0]
  if (stay.verification.status === 'proven') return <p className="note mt-5">{t('review.proven')}</p>
  return (
    <>
      <p className="mt-3">{t('review.proofText')}</p>
      <ul className="mt-5">
        <li className="file">
          <div><h3>{t('review.paper')}</h3><p className="s">{t('review.paperText')}</p></div>
          {hasPaper(stay) ? <p className="font-semibold" role="status">{t('review.saved')}</p> : <AddProof id="paper" type="agreement" upload={upload} className="btn2">{t('review.addFile')}</AddProof>}
        </li>
        <li className="file">
          <div><h3>{t('review.months')}</h3><p className="s">{saved.length ? t('review.monthsSaved', { list: saved.map((p) => showMonth(p.month)).join(', ') }) : t('review.monthsText')}</p></div>
          {saved.length >= MONTHS_NEEDED ? <p className="font-semibold" role="status">{t('review.saved')}</p> : chosen && (
            <div className="flex flex-wrap items-end gap-3">
              <Field id="months" label={t('review.whichMonth')} as="select" className="min-w-44" value={chosen} onChange={(e) => setMonth(e.target.value)} options={open.map((m) => [m, showMonth(m)])} />
              <button type="button" className="btn2" onClick={() => setSheet(true)}>{t('review.addMonth')}</button>
            </div>
          )}
        </li>
      </ul>
      <UploadStatus upload={upload} label={t('review.paper')} />
      <AskOwner stay={stay} />
      {chosen && <SaveRent key={chosen} stay={stay} month={chosen} open={sheet} onClose={() => setSheet(false)} />}
    </>
  )
}

function Form({ pg, stay, old, onSent }) {
  const { t } = useTranslation()
  const names = t('reviews.parts', { returnObjects: true })
  const left = stay.case.movedOutOn
  const start = { ...(old ? { scores: old.scores, text: old.text, when: old.when } : { ...EMPTY, when: left ? 'now' : 'after' }) }
  const draft = drafts.use()[pg.id] ?? start
  const set = (part) => drafts.set((all) => ({ ...all, [pg.id]: { ...draft, ...part } }))
  const [attempt, setAttempt] = useState(0)
  const send = useChangeReview()
  const { scores, text, when } = draft
  const proven = stay.verification.status === 'proven'
  const without = names.filter((_, i) => !scores[i])
  const missing = {
    ...(!proven && !hasPaper(stay) && { paper: t('review.needPaper') }),
    ...(!proven && withProof(stay).length < MONTHS_NEEDED && { months: t('review.needMonths') }),
    ...(without.length && { [`stars-${scores.indexOf(0)}`]: t('review.needScores', { list: without.join(', ') }) }),
    ...(text.trim().length < 20 && { words: t('review.needText') }),
  }
  const submit = (e) => {
    e.preventDefault()
    setAttempt(attempt + 1)
    if (Object.keys(missing).length) return
    send.mutate({ path: `/stays/${stay.id}/review`, method: old ? 'PUT' : 'POST', body: { scores, text: text.trim(), when } }, { onSuccess: () => { drafts.set(({ [pg.id]: _, ...rest }) => rest); onSent(when) } })
  }
  return (
    <form className="two mt-10" noValidate onSubmit={submit}>
      <div>
        {attempt > 0 && <div className="mb-8"><ErrorSummary title={t('review.missing')} errors={missing} attempt={attempt} /></div>}
        <section className="sec">
          <h2>{t('review.stay')}</h2>
          <dl className="kv mt-4 max-w-110"><dt>{t('review.from')}</dt><dd>{showDate(stay.movedIn)}</dd><dt>{t('review.to')}</dt><dd>{left ? showDate(left) : t('review.still')}</dd></dl>
          {!left && <Link className="lnk mt-2" to="/me/last-day" onClick={() => chooseRecord(stay.id)}>{t('review.movedOut')}</Link>}
        </section>
        <section className="sec"><h2>{t('review.proof')}</h2><Proof stay={stay} /></section>
        <section className="sec">
          <h2>{t('review.yours')}</h2>
          <div className="mt-3">{names.map((name, i) => <Stars key={name} id={`stars-${i}`} name={name} value={scores[i]} onChange={(n) => set({ scores: scores.map((x, j) => (j === i ? n : x)) })} />)}</div>
          <Field id="words" className="mt-5" label={t('review.text')} as="textarea" maxLength={600} placeholder={t('review.example')} hint={`${t('review.textHint')} ${t('review.letters', { count: 600 - text.length })}`} value={text} onChange={(e) => set({ text: e.target.value })} />
        </section>
        <section className="sec">
          <h2>{t('review.whenTitle')}</h2>
          <div className="mt-3" role="radiogroup" aria-label={t('review.whenTitle')}>
            {(left ? ['now'] : ['after', 'now']).map((k) => (
              <label key={k} className="tick"><input className="ck" type="radio" name="when" checked={when === k || !!left} onChange={() => set({ when: k })} /><span>{t(`review.when.${k}`)}{k === 'after' && <span className="s block">{t('review.safer')}</span>}</span></label>
            ))}
          </div>
          {send.isError && <p role="alert" className="err mt-4">{t('review.failed')}</p>}
          <Button className="btn mt-5" busy={send.isPending}>{t('review.send')}</Button>
        </section>
      </div>
      <aside className="side">
        <h2 className="text-part">{t('review.seen')}</h2>
        <p className={without.length ? 'fig no mt-3' : 'fig mt-3'}>{without.length ? t('review.yourScore') : <><Star />{averageOf(scores)}</>}</p>
        <p className="s">{left ? t('review.until', { year: left.slice(0, 4) }) : t('reviews.livesThere')}</p>
        <p className="mt-3 whitespace-pre-line wrap-anywhere">{text || t('review.yourWords')}</p>
        <p className="s mt-3">{t('review.filesNever')}</p>
      </aside>
    </form>
  )
}

function View({ id }) {
  const { t } = useTranslation()
  const page = useQuery({ queryKey: ['pg', id], queryFn: () => api(`/pgs/${id}`) })
  const stays = useStays()
  const mine = useMyReviews()
  const [sent, setSent] = useState(null)
  const all = [page, stays, mine]
  if (useLoading(all.some((q) => q.isPending))) return <LoadingPage title={t('reviews.write')} />
  if (page.error?.status === 404) return <NotFound />
  const failed = all.find((q) => !q.data)
  if (failed) return <Page title={t('reviews.write')}><Problem as="h1" title={t('review.loadFailed')} error={failed.error} retry={() => all.forEach((q) => q.refetch())} /></Page>
  const { pg } = page.data
  const stay = stays.data.stays.find((s) => s.pg.id === pg.id)
  const old = stay && mine.data.reviews.find((r) => r.stay === stay.id)
  const title = t(old ? 'review.editTitle' : 'review.title', { name: pg.name })
  return (
    <Page title={title} className="w pt-4 pb-18">
      <Link className="lnk back" to={`/pgs/${pg.id}`}><Icon name="back" /><span>{pg.name}</span></Link>
      <h1 className="mt-2 wrap-anywhere">{title}</h1>
      {sent ? (
        <div role="status" className="mt-6 max-w-180">
          <p className="lead">{t('review.sent')}</p>
          <h2 className="mt-10">{t('review.after')}</h2>
          <ol className="mt-3"><li className="li">1. {t('review.after1')}</li><li className="li">2. {t(sent === 'after' && !stay.case.movedOutOn ? 'review.afterHold' : 'review.afterNow')}</li><li className="li">3. {t('review.after3')}</li></ol>
          <Link className="btn2 mt-6" to="/me/reviews">{t('review.seeMine')}</Link>
        </div>
      ) : old?.status === 'removed' ? <p className="lead mt-3">{t('myReviews.note.removed')} {t('myReviews.reason', { reason: old.reason })}</p> : (
        <>
          <p className="lead mt-3">{t(old ? 'review.editLead' : 'review.lead')}</p>
          {stay ? <Form pg={pg} stay={stay} old={old} onSent={setSent} /> : <div className="mt-10"><StayForm pg={pg} /></div>}
        </>
      )}
    </Page>
  )
}

export default function WriteReview() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { data: me } = useMe()
  if (me && !me.ratings) return <NotFound />
  return <StudentOnly title={t('reviews.write')}>{() => <View key={id} id={id} />}</StudentOnly>
}
