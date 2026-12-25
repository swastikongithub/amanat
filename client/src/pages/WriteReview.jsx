import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { Choices, ErrorSummary, Field } from '../components/Field.jsx'
import { Light } from '../components/Light.jsx'
import { Money } from '../components/Money.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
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
// Kept in this tab, one for each stay, so that a reload does not lose what they wrote, and the next person never reads it.
const drafts = stored('amanat.review', {}, 'sessionStorage')

// Five small lights and a word. Real radio buttons lie unseen over the lights.
function Score({ name, value, onChange, id }) {
  const { t } = useTranslation()
  const group = useId()
  return (
    <div className="score" role="radiogroup" aria-label={name}>
      <span>{name}</span>
      <span>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="lamp">
            <input id={n === 1 ? id : undefined} type="radio" name={group} checked={value === n} onChange={() => onChange(n)} aria-label={t('review.outOf', { n })} />
            <Light size="score" fill={value >= n ? 1 : 0} />
          </label>
        ))}
      </span>
      <span className="s">{value > 0 && t('review.words', { returnObjects: true })[value - 1]}</span>
    </div>
  )
}

// Someone without a record here first says when they stayed. That starts their record, in three steps for the server.
// If one of them fails, the form stays, and the next press goes on with the same record: `stay` as soon as the page knows it, or `made`.
function StayForm({ pg, stay, onStart, onDone }) {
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
  const made = useRef(null)
  const lookAgain = () => client.invalidateQueries({ queryKey: ['stays'] })
  const save = useMutation({
    mutationFn: async () => {
      made.current ??= stay?.id ?? (await api('/stays', { method: 'POST', body: { building: pg.id, movedIn: form.from } })).id
      await api(`/stays/${made.current}`, { method: 'PATCH', body: { movedIn: form.from, deposit: toPaise(form.deposit), step: 5, finished: true } })
      if (!form.still) await api(`/stays/${made.current}/moved-out`, { method: 'PUT', body: { on: form.to } })
    },
    onSuccess: async () => { await lookAgain(); onDone() },
    onError: () => { lookAgain() },
  })
  const field = (id, label, more) => <Field className="mt-6" id={id} label={label} error={errors[id]} value={form[id]} onChange={(e) => set({ [id]: e.target.value })} {...more} />
  const good = form.from && form.from <= today && (form.still || (form.to && form.to <= today && form.to >= form.from)) && isAmount(form.deposit)
  return (
    <form className="max-w-180" noValidate onSubmit={(e) => { e.preventDefault(); setAttempt(attempt + 1); if (good) { onStart(); save.mutate() } }}>
      <ErrorSummary title={t('review.missing')} errors={errors} attempt={attempt} />
      <section className="mt-6 first:mt-0">
        <h2>{t('review.stay')}</h2>
        {field('from', t('review.from'), { className: 'mt-5', type: 'date', max: today })}
        <Choices className="mt-6" equal label={t('review.stillAsk')} options={[[true, t('review.still')], [false, t('review.left')]]} value={form.still} onChange={(still) => set({ still })} />
        {!form.still && field('to', t('review.to'), { type: 'date', min: form.from, max: today })}
        {field('deposit', t('review.deposit'), { as: Money, hint: t('review.depositHint') })}
        {save.isError && <p role="alert" className="err mt-4">{t(save.error.code === 'you_run_it' ? 'start.youRunIt' : 'review.stayFailed')}</p>}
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
  if (stay.verification.status === 'proven') return <p className="lead">{t('review.proven')}</p>
  return (
    <>
      <p className="lead">{t('review.proofText')}</p>
      <ul className="mt-3">
        <li className="file">
          <div><h3>{t('review.paper')}</h3><p className="s">{t('review.paperText')}</p></div>
          {hasPaper(stay) ? <p className="s" role="status">{t('review.saved')}</p> : <AddProof id="paper" type="agreement" upload={upload}>{t('review.addFile')}</AddProof>}
        </li>
        <li className="file">
          <div><h3>{t('review.months')}</h3><p className="s">{saved.length ? t('review.monthsSaved', { list: saved.map((p) => showMonth(p.month)).join(', ') }) : t('review.monthsText')}</p></div>
          {saved.length >= MONTHS_NEEDED ? <p className="s" role="status">{t('review.saved')}</p> : chosen && (
            <div className="flex flex-wrap items-end gap-3">
              <Field id="months" label={t('review.whichMonth')} as="select" className="min-w-44" value={chosen} onChange={(e) => setMonth(e.target.value)} options={open.map((m) => [m, showMonth(m)])} />
              <Pane className="min-h-13.5" arrow="next" onClick={() => setSheet(true)}>{t('review.addMonth')}</Pane>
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
  const draft = drafts.use()[stay.id] ?? start
  const set = (part) => drafts.set((all) => ({ ...all, [stay.id]: { ...draft, ...part } }))
  const [attempt, setAttempt] = useState(0)
  const send = useChangeReview()
  const { scores, text, when } = draft
  const proven = stay.verification.status === 'proven'
  const without = names.filter((_, i) => !scores[i])
  const missing = {
    ...(!proven && !hasPaper(stay) && { paper: t('review.needPaper') }),
    ...(!proven && withProof(stay).length < MONTHS_NEEDED && { months: t('review.needMonths') }),
    ...(without.length && { [`score-${scores.indexOf(0)}`]: t('review.needScores', { list: without.join(', ') }) }),
    ...(text.trim().length < 20 && { words: t('review.needText') }),
  }
  const submit = (e) => {
    e.preventDefault()
    setAttempt(attempt + 1)
    if (Object.keys(missing).length) return
    send.mutate({ path: `/stays/${stay.id}/review`, method: old ? 'PUT' : 'POST', body: { scores, text: text.trim(), when } }, { onSuccess: () => { drafts.set(({ [stay.id]: _, ...rest }) => rest); onSent(when) } })
  }
  return (
    <form className="two split mt-8" noValidate onSubmit={submit}>
      <div>
        {attempt > 0 && <div className="mb-8 empty:hidden"><ErrorSummary title={t('review.missing')} errors={missing} attempt={attempt} /></div>}
        <section>
          <h2>{t('review.stay')}</h2>
          <dl className="facts-of mt-2">
            <div><dt>{t('review.from')}</dt><dd>{showDate(stay.movedIn)}</dd></div>
            <div><dt>{t('review.to')}</dt><dd>{left ? showDate(left) : t('review.still')}</dd></div>
          </dl>
          {!left && <Pane className="mt-4" arrow="next" to="/me/last-day" onClick={() => chooseRecord(stay.id)}>{t('review.movedOut')}</Pane>}
        </section>
        <section className="part"><h2>{t('review.proof')}</h2><Proof stay={stay} /></section>
        <section className="part">
          <h2>{t('review.yours')}</h2>
          <div>{names.map((name, i) => <Score key={name} id={`score-${i}`} name={name} value={scores[i]} onChange={(n) => set({ scores: scores.map((x, j) => (j === i ? n : x)) })} />)}</div>
          <Field
            id="words" className="mt-6" label={t('review.text')} as="textarea" maxLength={600} placeholder={t('review.example')}
            hint={`${t('review.textHint')} ${t('review.letters', { count: 600 - text.length })}`} value={text} onChange={(e) => set({ text: e.target.value })}
          />
        </section>
        <section className="part">
          <h2>{t('review.whenTitle')}</h2>
          {left ? <p className="lead">{t('review.nowOnly')}</p> : (
            <Choices
              className="mt-4" quiet equal label={t('review.whenTitle')} hint={t('review.safer')}
              options={['after', 'now'].map((k) => [k, t(`review.when.${k}`)])} value={when} onChange={(k) => set({ when: k })}
            />
          )}
          {send.isError && <p role="alert" className="err mt-4">{t('review.failed')}</p>}
          <Button className="btn mt-6" busy={send.isPending}>{t('review.send')}</Button>
        </section>
      </div>
      <Night label={t('review.seen')}>
        <h2 className="text-part">{t('review.seen')}</h2>
        <p className={without.length ? 's mt-3' : 'mt-3 font-semibold'}>{without.length ? t('review.yourScore') : t('review.score', { score: averageOf(scores) })}</p>
        <p className="s">{left ? t('review.until', { year: left.slice(0, 4) }) : t('reviews.livesThere')}</p>
        <p className="mt-3 whitespace-pre-line wrap-anywhere">{text || t('review.yourWords')}</p>
        <hr className="night-line" />
        <p className="s">{t('review.filesNever')}</p>
      </Night>
    </form>
  )
}

function View({ id }) {
  const { t } = useTranslation()
  const page = useQuery({ queryKey: ['pg', id], queryFn: () => api(`/pgs/${id}`) })
  const stays = useStays()
  const mine = useMyReviews()
  const [sent, setSent] = useState(null)
  const [starting, setStarting] = useState(false)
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
    <Page title={title}>
      <Pane quiet arrow="back" to={`/pgs/${pg.id}`}>{pg.name}</Pane>
      <h1 className="mt-4 wrap-anywhere">{title}</h1>
      {sent ? (
        <div role="status" className="max-w-180">
          <p className="lead mt-2">{t('review.sent')}</p>
          <h2 className="mt-12">{t('review.after')}</h2>
          <ol className="sayings mt-2"><li>{t('review.after1')}</li><li>{t(sent === 'after' && !stay.case.movedOutOn ? 'review.afterHold' : 'review.afterNow')}</li><li>{t('review.after3')}</li></ol>
          <Pane className="mt-6" arrow="next" to="/me/reviews">{t('review.seeMine')}</Pane>
        </div>
      ) : old?.status === 'removed' ? <p className="lead mt-2">{t('myReviews.note.removed')} {t('myReviews.reason', { reason: old.reason })}</p> : (
        <>
          <p className="lead mt-2">{t(old ? 'review.editLead' : 'review.lead')}</p>
          {stay && !starting ? <Form pg={pg} stay={stay} old={old} onSent={setSent} />
            : <div className="mt-10"><StayForm pg={pg} stay={stay} onStart={() => setStarting(true)} onDone={() => setStarting(false)} /></div>}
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
