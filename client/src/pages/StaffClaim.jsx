import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Facts } from '../components/Check.jsx'
import { Field } from '../components/Field.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Problem } from '../components/Problem.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { LoadingPage, useLoading } from '../components/Loading.jsx'
import { api } from '../lib/api.js'
import { showDay } from '../lib/format.js'
import NotFound from './NotFound.jsx'

function useClaimSend(id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ path, body }) => api(`/staff/claims/${id}/${path}`, { method: 'POST', body }),
    onSuccess: () => Promise.all([['staff'], ['queue']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}

function Call({ claim: c }) {
  const { t } = useTranslation()
  const call = useClaimSend(c.id)
  const [form, setForm] = useState({ number: c.phone ?? '', source: '' })
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) })
  return (
    <form onSubmit={(e) => { e.preventDefault(); call.mutate({ path: 'call', body: { number: form.number.trim(), source: form.source.trim() } }) }}>
      <h2 className="text-part">{t('staffClaim.call')}</h2>
      <p className="mt-1">{t('staffClaim.callText', { name: c.name })}</p>
      <Field className="mt-4" label={t('staffClaim.number')} type="tel" maxLength={20} {...field('number')} />
      <Field className="mt-4" label={t('staffClaim.source')} maxLength={300} hint={t('staffClaim.sourceHint')} {...field('source')} />
      <Button className="btn mt-5 mb-2 w-full" busy={call.isPending} notYet={!(form.number.trim() && form.source.trim()) && t('staffClaim.numberFirst')}>{t(c.status === 'called' ? 'staffClaim.newCode' : 'staffClaim.getCode')}</Button>
      {call.isError && <p role="alert" className="bad mt-3">{t('staffClaim.callFailed')}</p>}
      {call.data && <div role="status" className="mt-5"><p>{t('staffClaim.read')}</p><p className="sum mt-2">{call.data.code.slice(0, 3)} {call.data.code.slice(3)}</p><p className="s mt-2">{t('staffClaim.once')}</p></div>}
    </form>
  )
}

function Close({ claim: c }) {
  const { t } = useTranslation()
  const close = useClaimSend(c.id)
  const [reason, setReason] = useState('')
  const key = c.status === 'verified' ? 'end' : 'refuse'
  return (
    <form onSubmit={(e) => { e.preventDefault(); close.mutate({ path: 'close', body: { reason: reason.trim() } }) }}>
      <h2 className="text-part">{t(`staffClaim.${key}`)}</h2>
      <Field className="mt-3" label={t('check.reason')} as="textarea" maxLength={1000} hint={t('staffClaim.reasonHint')} value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button className="btn2 mt-5 mb-2 w-full" busy={close.isPending} notYet={reason.trim().length < 10 && t('check.reasonShort')}>{t(`staffClaim.${key}Button`)}</Button>
      {close.isError && <p role="alert" className="bad mt-3">{t('check.saveFailed')}</p>}
    </form>
  )
}

function ClaimView({ id }) {
  const { t } = useTranslation()
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['staff', 'claim', id], queryFn: () => api(`/staff/claims/${id}`), retry: false })
  if (useLoading(isPending)) return <LoadingPage title={t('queue.items.claim')} />
  if (error?.status === 404) return <NotFound />
  if (!data) return <Page title={t('queue.items.claim')}><Problem small as="h1" title={t('check.failed')} error={error} retry={refetch} /></Page>
  const c = data.claim
  const title = t('staffClaim.title', { pg: c.pg })
  const rows = [
    [t('staffClaim.who'), `${c.name}, ${t(`claim.roles.${c.role}`)}`], [t('staffClaim.email'), c.email ?? t('log.gone')], [t('staffClaim.sent'), showDay(c.sentAt)],
    [t('edit.address'), [c.address, c.area].filter(Boolean).join(', ')], [t('staffClaim.saved'), c.phone ?? t('common.notKnown')],
    [t('staffClaim.others'), c.others.length ? c.others.map((o) => `${o.name}, ${t(`claim.roles.${o.role}`)}`).join('. ') : t('staffClaim.nobody')],
    ...(c.call ? [[t('staffClaim.called'), `${showDay(c.call.at)}, ${c.call.number}, ${c.call.source}`]] : []),
  ]
  const open = ['new', 'called'].includes(c.status)
  return (
    <Page title={title} className="w pt-4 pb-18">
      <Pane quiet arrow="back" to="/staff">{t('queue.title')}</Pane>
      <h1 className="mt-2 wrap-anywhere">{title}</h1>
      <p className="mt-2">{t(`staffClaim.states.${c.status}`)} {c.reason && t('myReviews.reason', { reason: c.reason })}</p>
      <div className="two mt-8">
        <Facts rows={rows} />
        {open ? <div><Night label={t('staffClaim.call')}><Call claim={c} /></Night><div className="mt-10"><Close claim={c} /></div></div>
          : c.status === 'verified' ? <Night label={t('staffClaim.end')}><Close claim={c} /></Night> : <p>{t('staffClaim.closed')}</p>}
      </div>
    </Page>
  )
}

export default function StaffClaim() {
  const { t } = useTranslation()
  const { id } = useParams()
  return <StaffOnly title={t('queue.items.claim')} roles={['admin']}><ClaimView key={id} id={id} /></StaffOnly>
}
