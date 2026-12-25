import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { Choices, Field } from '../components/Field.jsx'
import { Money } from '../components/Money.jsx'
import { Night } from '../components/Night.jsx'
import { OwnerOnly } from '../components/OwnerOnly.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Problem } from '../components/Problem.jsx'
import { Replies } from '../components/Replies.jsx'
import { LoadingPage, useLoading } from '../components/Loading.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { ApiError, api } from '../lib/api.js'
import { todayInIndia } from '../lib/days.js'
import { useFileLink } from '../lib/fileLink.js'
import { fileName } from '../lib/files.js'
import { inr, showDate, showMonth } from '../lib/format.js'
import { useOwnerSend } from '../lib/owner.js'
import { isAmount, toPaise } from '../lib/stays.js'
import { caseTitle } from './MyPg.jsx'
import NotFound from './NotFound.jsx'

const KINDS = ['returned', 'kept', 'will_pay', 'not_here']
const MAX_BYTES = 10 * 1024 * 1024

function useReceipt(id) {
  const send = useMutation({ mutationFn: ({ file }) => { if (file.size > MAX_BYTES) throw new ApiError(413, { code: 'too_large' }); return api(`/owner/cases/${id}/file`, { method: 'POST', part: file }) } })
  return { start: send.mutate, isPending: send.isPending, progress: null, error: send.error, file: send.variables?.file }
}

function ReplyForm({ c }) {
  const { t } = useTranslation()
  const appeal = c.state === 'counted'
  const today = todayInIndia()
  const [kind, setKind] = useState('returned')
  const [form, setForm] = useState({ amount: String((Math.max(0, c.owed - c.returned) || c.owed) / 100), on: today, text: '' })
  const [file, setFile] = useState(null)
  const [asked, setAsked] = useState(false)
  const upload = useReceipt(c.id)
  const send = useOwnerSend()
  const set = (part) => setForm({ ...form, ...part })
  const problem = (kind === 'returned' || appeal) && !file ? t(appeal ? 'ownerCase.needNew' : 'ownerCase.needReceipt')
    : kind === 'returned' && (!isAmount(form.amount) || !form.on || form.on > today) ? t('ownerCase.badAmount')
      : kind === 'kept' && form.text.trim().length < 10 ? t('ownerCase.needWhy') : null
  const submit = (e) => {
    e.preventDefault()
    setAsked(true)
    if (problem) return
    send.mutate({ path: `/cases/${c.id}/reply`, body: { kind, ...(form.text.trim() && { text: form.text.trim() }), ...(file && { file }), ...(kind === 'returned' && { amount: toPaise(form.amount), on: form.on }) } })
  }
  const wantsFile = appeal || kind === 'returned' || kind === 'kept'
  return (
    <form noValidate onSubmit={submit}>
      <h2>{t(appeal ? 'ownerCase.appeal' : 'ownerCase.words')}</h2>
      {appeal && <p className="mt-3">{t('ownerCase.appealText')}</p>}
      <Choices className="mt-4" quiet label={t('ownerCase.words')} options={KINDS.map((k) => [k, t(`ownerCase.kinds.${k}`)])} value={kind} onChange={(k) => { setKind(k); setAsked(false) }} />
      {kind === 'returned' && (
        <div className="g2 mt-5">
          <Field label={t('ownerCase.amount')} as={Money} value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
          <Field label={t('refund.date')} type="date" max={today} value={form.on} onChange={(e) => set({ on: e.target.value })} />
        </div>
      )}
      <Field className="mt-5" label={t(kind === 'kept' ? 'ownerCase.why' : 'ownerCase.more')} as="textarea" maxLength={1000} hint={t('ownerCase.textHint')} value={form.text} onChange={(e) => set({ text: e.target.value })} />
      {wantsFile && (
        <div className="file mt-5">
          <div><h3>{t(kind === 'returned' ? 'ownerCase.receipt' : 'ownerCase.bills')}</h3><p className="s">{t(kind === 'returned' ? 'ownerCase.receiptText' : 'ownerCase.billsText')}</p></div>
          {file ? <div className="flex items-center gap-4"><p className="font-semibold" role="status">{t('ownerCase.added')}</p><Pane onClick={() => setFile(null)}>{t('refund.remove')}</Pane></div>
            : <AddProof type="receipt" upload={upload} onSaved={({ id }) => setFile(id)} className="btn2">{t('review.addFile')}</AddProof>}
        </div>
      )}
      <UploadStatus upload={upload} label={t('ownerCase.receipt')} />
      {asked && problem && <p role="alert" className="bad mt-4">{problem}</p>}
      {send.isError && <p role="alert" className="err mt-4">{t('ownerCase.failed')}</p>}
      <Button className="btn mt-6" busy={send.isPending || upload.isPending}>{t('ownerCase.send')}</Button>
    </form>
  )
}

function SharedFile({ id, file, name }) {
  const { t } = useTranslation()
  const open = useFileLink(`/owner/cases/${id}/files/${file.id}/link`)
  return (
    <li>
      {open.data ? <Pane arrow="next" href={open.data.url} target="_blank" rel="noreferrer">{t('ownerCase.show', { name })}</Pane> : <Pane busy={open.isPending} onClick={() => open.mutate()}>{name}</Pane>}
      {open.isError && <p role="alert" className="bad">{t('proof.linkFailed')}</p>}
    </li>
  )
}

function CaseView({ id }) {
  const { t } = useTranslation()
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['owner', 'case', id], queryFn: () => api(`/owner/cases/${id}`), retry: false })
  if (useLoading(isPending)) return <LoadingPage title={t('nav.yourPg')} />
  if (error?.status === 404) return <NotFound />
  if (!data) return <Page title={t('nav.yourPg')}><Problem small as="h1" title={t('myPg.failed')} error={error} retry={refetch} /></Page>
  const c = data.case
  const title = caseTitle(c, t)
  const lead = c.appealing ? t('myPg.appealing') : c.state === 'owner_notified' ? t('ownerCase.replyBy', { date: showDate(c.replyBy) }) : c.state === 'in_review' ? t(c.replies.length ? 'myPg.reading' : 'myPg.canStill') : t(`myPg.states.${c.state}`)
  const showed = [
    [t('share.stay'), t('share.range', { from: showMonth(c.from), to: showMonth(c.to) })], [t('share.deposit'), inr(c.deposit)],
    ...(c.owed !== c.deposit ? [[t('ownerCase.owed'), inr(c.owed)]] : []),
    [t('share.returned'), c.returned ? inr(c.returned) : t('share.nothing')], [t('ownerCase.wasDue'), showDate(c.dueOn)],
  ]
  const mayReply = c.canReply && (!c.replies.length || c.state === 'counted' || c.replies.at(-1).kind === 'will_pay')
  return (
    <Page title={title} className="w pt-4 pb-18">
      <Pane quiet arrow="back" to="/owner">{c.pg}</Pane>
      <h1 className="mt-2">{title}</h1>
      <p className="lead mt-3">{lead}</p>
      <div className="two mt-10">
        <div className="grid gap-10">
          {c.reason && <section><h2>{t('share.reason')}</h2><p className="mt-3 wrap-anywhere">{c.reason}</p></section>}
          {c.replies.length > 0 && <section><h2>{t('ownerCase.said')}</h2><div className="mt-4"><Replies replies={c.replies} /></div></section>}
          {mayReply && <ReplyForm key={c.replies.length} c={c} />}
        </div>
        <Night label={t('ownerCase.showed')}>
          <h2 className="text-part">{t('ownerCase.showed')}</h2>
          <dl className="pairs mt-2">{showed.map(([what, value]) => <div key={what}><dt>{what}</dt><dd>{value}</dd></div>)}</dl>
          {c.files.length > 0 && <ul className="mt-5 grid gap-2">{c.files.map((f) => <SharedFile key={f.id} id={c.id} file={f} name={fileName(f, c.files, t)} />)}</ul>}
          <p className="s mt-4">{t('ownerCase.chosen')}</p>
        </Night>
      </div>
    </Page>
  )
}

export default function OwnerCase() {
  const { t } = useTranslation()
  const { id } = useParams()
  return <OwnerOnly title={t('nav.yourPg')}>{() => <CaseView key={id} id={id} />}</OwnerOnly>
}
