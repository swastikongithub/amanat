import { useMutation } from '@tanstack/react-query'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../lib/api.js'
import { useMe } from '../lib/session.js'
import { Button } from './Button.jsx'
import { Field } from './Field.jsx'
import { signInFor } from './PgReviews.jsx'
import { Sheet } from './Sheet.jsx'

const SHORTEST = 5 // letters, as on the server

function Question({ question: { text, answers } }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const action = open ? t('ask.hide') : t('ask.read', { count: answers.length })
  return (
    <li className="mt-3">
      <h3 className="text-body wrap-anywhere">{text}</h3>
      <p className="text-soft">{t('ask.answered', { count: answers.length })} <button type="button" className="lnk pg-read" aria-expanded={open} aria-label={t('ask.readLabel', { action, question: text })} onClick={() => setOpen(!open)}>{action}</button></p>
      {open && answers.map((answer, i) => <p key={i} className="mt-2 max-w-[38em] whitespace-pre-line wrap-anywhere">{answer}</p>)}
    </li>
  )
}

function Ask({ pg, open, onClose }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const send = useMutation({ mutationFn: () => api(`/pgs/${pg.id}/questions`, { method: 'POST', body: { text: text.trim() } }), onSuccess: () => setText('') })
  return (
    <Sheet title={t('ask.sheet')} open={open} onClose={() => { onClose(); if (send.isSuccess) send.reset() }}>
      {send.isSuccess ? <p role="status" className="note mt-5">{t('ask.sent')}</p> : (
        <form className="mt-5" noValidate onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
          <Field label={t('ask.yours')} data-first maxLength={300} hint={t('ask.lead')} placeholder={t('ask.example')} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="sheet-end">
            {send.isError && <p role="alert" className="err">{t(send.error.status === 429 ? 'common.tooMany' : 'ask.failed')}</p>}
            <Button busy={send.isPending} notYet={text.trim().length < SHORTEST && t('ask.short')}>{t('ask.send')}</Button>
          </div>
        </form>
      )}
    </Sheet>
  )
}

// Questions with an answer, and a way to ask one. Only students with a proven stay can answer.
export const PgQuestions = memo(function PgQuestions({ pg }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const [asking, setAsking] = useState(false)
  return (
    <section className="sec" id="questions" tabIndex={-1} aria-label={t('ask.title')}>
      <h2>{t('ask.title')}</h2>
      {pg.questions.length ? <ul>{pg.questions.map((q) => <Question key={q.id} question={q} />)}</ul> : <p className="mt-3 text-soft">{t('ask.none')} {t('ask.lead')}</p>}
      {me && !me.user ? <Link className="btn2 mt-5" to={signInFor(pg, 'questions')}>{t('ask.signIn')}</Link>
        : <button type="button" className="btn2 mt-5" aria-haspopup="dialog" onClick={() => setAsking(true)}>{t('ask.open')}</button>}
      <Ask pg={pg} open={asking} onClose={() => setAsking(false)} />
    </section>
  )
})
