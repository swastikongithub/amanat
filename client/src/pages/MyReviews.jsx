import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Star } from '../components/Icon.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { LoadingPage, useLoading } from '../components/Loading.jsx'
import { StudentOnly } from '../components/StudentOnly.jsx'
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
    <li className="box">
      <div className="flex flex-wrap justify-between gap-x-6 gap-y-2"><h2 className="wrap-anywhere">{r.pg.name}</h2><p className="font-semibold" aria-live="polite">{t(`myReviews.status.${state}`)}</p></div>
      <p className="fig mt-3"><Star />{averageOf(r.scores)}</p>
      <p className="mt-1 whitespace-pre-line wrap-anywhere">{r.text}</p>
      <p className="s mt-2">{t(`myReviews.note.${state}`)} {r.reason && t('myReviews.reason', { reason: r.reason })}</p>
      {!fixed && (
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          <Link className="lnk" to={`/pgs/${r.pg.id}/review`}>{t('myReviews.edit')}</Link>
          {!r.left && r.status !== 'refused' && <Button className="lnk" busy={change.isPending} onClick={() => change.mutate({ path: `${path}/when`, method: 'PUT', body: { when: r.when === 'now' ? 'after' : 'now' } })}>{t(r.when === 'now' ? 'myReviews.hide' : 'myReviews.publish')}</Button>}
          <Button className="lnk" busy={change.isPending} onClick={remove}>{t('myReviews.delete')}</Button>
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
      {waiting ? <div className="note mt-4"><p className="whitespace-pre-line wrap-anywhere">{q.mine.text}</p><p className="s mt-1" role="status">{t('myPg.words.waiting')}</p></div> : (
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
    <div className="mt-8 max-w-190">
      {reviews.length > 0 && <ul className="grid gap-4">{reviews.map((r) => <Mine key={r.stay} review={r} />)}</ul>}
      {!reviews.length && <p className="lead">{t(open.length ? 'myReviews.none' : 'myReviews.noStay')}</p>}
      {open.map((s) => <WriteBox key={s.id} stay={s} />)}
      {!open.length && !reviews.length && <Link className="btn2 mt-6" to="/pgs">{t('myReviews.find')}</Link>}
      {questions.length > 0 && (
        <section className="mt-12"><h2>{t('myReviews.questions')}</h2><p className="mt-3">{t('myReviews.questionsText')}</p><ul className="mt-5">{questions.map((q) => <Question key={q.id} question={q} />)}</ul></section>
      )}
    </div>
  )
}

function View() {
  const { t } = useTranslation()
  const mine = useMyReviews()
  const stays = useStays()
  if (useLoading(mine.isPending || stays.isPending)) return <LoadingPage title={t('myReviews.title')} />
  const failed = [mine, stays].find((q) => !q.data)
  return (
    <Page title={t('myReviews.title')}>
      <h1>{t('myReviews.title')}</h1>
      {failed ? <Problem title={t('myReviews.failed')} error={failed.error} retry={() => { mine.refetch(); stays.refetch() }} /> : <List {...mine.data} stays={stays.data.stays} />}
    </Page>
  )
}

export default function MyReviews() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  if (me && !me.ratings) return <NotFound />
  return <StudentOnly title={t('myReviews.title')}>{() => <View />}</StudentOnly>
}
