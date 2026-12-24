import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Icon } from '../components/Icon.jsx'
import { Money } from '../components/Money.jsx'
import { OwnerOnly } from '../components/OwnerOnly.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { Replies } from '../components/Replies.jsx'
import { LoadingPage, useLoading } from '../components/Loading.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { ApiError, api } from '../lib/api.js'
import { todayInIndia } from '../lib/days.js'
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
  const [form, setForm] = useState({ amount: String((c.owed - c.returned || c.owed) / 100), on: today, text: '' })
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
      <div className="mt-3" role="radiogroup" aria-label={t('ownerCase.words')}>
        {KINDS.map((k) => <label key={k} className="tick"><input className="ck" type="radio" name="kind" checked={kind === k} onChange={() => { setKind(k); setAsked(false) }} /><span>{t(`ownerCase.kinds.${k}`)}</span></label>)}
      </div>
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
          {file ? <div className="flex items-center gap-4"><p className="font-semibold" role="status">{t('ownerCase.added')}</p><button type="button" className="lnk" onClick={() => setFile(null)}>{t('refund.remove')}</button></div>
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

function SharedFile({ id, file }) {
  const { t } = useTranslation()
  const name = t(`proof.types.${file.type}`)
  const open = useMutation({ mutationFn: () => api(`/owner/cases/${id}/files/${file.id}/link`) })
  return (
    <li className="li">
      {open.data ? <a className="lnk" href={open.data.url} target="_blank" rel="noreferrer">{t('ownerCase.show', { name })}</a> : <Button className="lnk" busy={open.isPending} onClick={() => open.mutate()}>{name}</Button>}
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
  const mayReply = c.canReply && (!c.replies.length || c.state === 'counted' || c.replies.at(-1).kind === 'will_pay')
  return (
    <Page title={title} className="w pt-4 pb-18">
      <Link className="lnk back" to="/owner"><Icon name="back" /><span>{c.pg}</span></Link>
      <h1 className="mt-2">{title}</h1>
      <p className="lead mt-3">{lead}</p>
      <div className="two mt-10">
        <div className="grid gap-10">
          {c.reason && <section><h2>{t('share.reason')}</h2><p className="mt-3 wrap-anywhere">{c.reason}</p></section>}
          {c.replies.length > 0 && <section><h2>{t('ownerCase.said')}</h2><div className="mt-4"><Replies replies={c.replies} /></div></section>}
          {mayReply && <ReplyForm key={c.replies.length} c={c} />}
        </div>
        <aside className="side">
          <h2 className="text-part">{t('ownerCase.showed')}</h2>
          <dl className="kv mt-3">
            <dt>{t('share.stay')}</dt><dd>{t('share.range', { from: showMonth(c.from), to: showMonth(c.to) })}</dd>
            <dt>{t('share.deposit')}</dt><dd>{inr(c.deposit)}</dd>
            {c.owed !== c.deposit && <><dt>{t('ownerCase.owed')}</dt><dd>{inr(c.owed)}</dd></>}
            <dt>{t('share.returned')}</dt><dd>{c.returned ? inr(c.returned) : t('share.nothing')}</dd>
            <dt>{t('ownerCase.wasDue')}</dt><dd>{showDate(c.dueOn)}</dd>
          </dl>
          {c.files.length > 0 && <ul className="mt-4">{c.files.map((f) => <SharedFile key={f.id} id={c.id} file={f} />)}</ul>}
          <p className="s mt-4">{t('ownerCase.chosen')}</p>
        </aside>
      </div>
    </Page>
  )
}

export default function OwnerCase() {
  const { t } = useTranslation()
  const { id } = useParams()
  return <OwnerOnly title={t('nav.yourPg')}>{() => <CaseView key={id} id={id} />}</OwnerOnly>
}
