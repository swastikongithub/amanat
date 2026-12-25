import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Problem } from '../components/Problem.jsx'
import { useLoading } from '../components/Loading.jsx'
import { LoadingColumn, StudentOnly } from '../components/StudentOnly.jsx'
import { toast } from '../components/Toast.jsx'
import { WriteBox } from '../components/WriteBox.jsx'
import { averageOf, useChangeReview, useMyReviews } from '../lib/reviews.js'
import { useMe } from '../lib/session.js'
import { useStays } from '../lib/stays.js'
import NotFound from './NotFound.jsx'

function Mine({ review: r }) {
  const { t } = useTranslation()
  const change = useChangeReview()
  const path = `/stays/${r.stay}/review`
  const state = r.status !== 'passed' ? r.status : r.live ? 'live' : 'held'
  const fixed = r.status === 'removed'
  // A promise, because this review is already gone from the page when the answer comes. A failure shows below, from change.isError.
  const remove = () => change.mutateAsync({ path, method: 'DELETE' }).then(() => toast(t('myReviews.deleted', { name: r.pg.name }), () => change.mutateAsync({ path: `${path}/restore` })), () => {})
  return (
    <li className="border-b border-line pb-8 last:border-b-0 last:pb-0">
      <h2 className="wrap-anywhere">{r.pg.name}</h2>
      <p className="mt-2 font-semibold">{t('review.score', { score: averageOf(r.scores) })}</p>
      <p className="mt-1 whitespace-pre-line wrap-anywhere">{r.text}</p>
      <p className="s mt-3" aria-live="polite"><strong className="font-semibold text-ink">{t(`myReviews.status.${state}`)}.</strong> {t(`myReviews.note.${state}`)} {r.reason && t('myReviews.reason', { reason: r.reason })}</p>
      {!fixed && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Pane arrow="next" to={`/pgs/${r.pg.id}/review`}>{t('myReviews.edit')}</Pane>
          {!r.left && r.status !== 'refused' && <Pane busy={change.isPending && change.variables.method === 'PUT'} onClick={() => change.mutate({ path: `${path}/when`, method: 'PUT', body: { when: r.when === 'now' ? 'after' : 'now' } })}>{t(r.when === 'now' ? 'myReviews.hide' : 'myReviews.publish')}</Pane>}
          <Pane busy={change.isPending && change.variables.method === 'DELETE'} onClick={remove}>{t('myReviews.delete')}</Pane>
        </div>
      )}
      {change.isError && <p role="alert" className="bad mt-2">{t('settings.failed')}</p>}
    </li>
  )
}

function Question({ question: q }) {
  const { t } = useTranslation()
  const send = useChangeReview()
  const [text, setText] = useState(q.mine?.text ?? '')
  const waiting = q.mine?.status === 'waiting'
  return (
    <li className="border-b border-line py-5">
      <h3 className="wrap-anywhere">{q.text}</h3>
      <p className="s">{q.pg}</p>
      {waiting ? <div className="mt-3"><p className="whitespace-pre-line wrap-anywhere">{q.mine.text}</p><p className="s mt-1" role="status">{t('myPg.words.waiting')}</p></div> : (
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); send.mutate({ path: `/questions/${q.id}/answers`, body: { text: text.trim() } }) }}>
          {q.mine && <p className="err mb-4 wrap-anywhere">{t('myPg.wordsRefused')} {t('myReviews.reason', { reason: q.mine.reason })}</p>}
          <Field label={t('myReviews.answer')} as="textarea" maxLength={600} hint={t('myReviews.answerHint')} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="mt-3 flex flex-wrap items-center gap-3"><Button className="btn2" busy={send.isPending} notYet={(text.trim().length < 2 || text.trim() === q.mine?.text) && t('myReviews.writeFirst')}>{t('myReviews.post')}</Button></div>
          {send.isError && <p role="alert" className="bad mt-2">{t('myReviews.postFailed')}</p>}
        </form>
      )}
    </li>
  )
}

function List({ reviews, questions, stays }) {
  const { t } = useTranslation()
  const open = stays.filter((s) => !reviews.some((r) => r.stay === s.id))
  return (
    <div className="mt-8">
      {reviews.length > 0 && <ul className="grid gap-8">{reviews.map((r) => <Mine key={r.stay} review={r} />)}</ul>}
      {!reviews.length && <p className="lead">{t(open.length ? 'myReviews.none' : 'myReviews.noStay')}</p>}
      {open.map((s) => <WriteBox key={s.id} stay={s} />)}
      {!open.length && !reviews.length && <Pane className="mt-6" arrow="next" to="/pgs">{t('myReviews.find')}</Pane>}
      {questions.length > 0 && (
        <section className="part"><h2>{t('myReviews.questions')}</h2><p className="lead">{t('myReviews.questionsText')}</p><ul className="mt-5">{questions.map((q) => <Question key={q.id} question={q} />)}</ul></section>
      )}
    </div>
  )
}

function View() {
  const { t } = useTranslation()
  const mine = useMyReviews()
  const stays = useStays()
  if (useLoading(mine.isPending || stays.isPending)) return <LoadingColumn title={t('myReviews.title')} />
  const failed = [mine, stays].find((q) => !q.data)
  return (
    <Page title={t('myReviews.title')} className="w col page">
      <h1>{t('myReviews.title')}</h1>
      {failed ? <Problem title={t('myReviews.failed')} error={failed.error} retry={() => { mine.refetch(); stays.refetch() }} /> : <List {...mine.data} stays={stays.data.stays} />}
    </Page>
  )
}

export default function MyReviews() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  if (me && !me.ratings) return <NotFound />
  return <StudentOnly title={t('myReviews.title')} loading={<LoadingColumn title={t('myReviews.title')} />}>{() => <View />}</StudentOnly>
}
