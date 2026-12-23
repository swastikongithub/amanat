import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../lib/api.js'
import NotFound from '../pages/NotFound.jsx'
import { Field } from './Field.jsx'
import { Icon } from './Icon.jsx'
import { Page } from './Page.jsx'
import { Problem } from './Problem.jsx'
import { LoadingPage } from './StudentOnly.jsx'

const REASON = 10

// "In another account" already says that it is in another stay.
export const flagWords = (kinds, t) => (kinds.length ? kinds.filter((k) => k !== 'same_file' || !kinds.includes('shared_by_accounts')).map((k) => t(`queue.flags.${k}`)).join('. ') : t('queue.noFlags'))

// Sends something about one check, then reads that check and the queue again.
export function useCheck(base) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ path = '', method = 'POST', body }) => api(`/staff/check/${base}${path}`, { method, body }),
    onSuccess: () => Promise.all([['check'], ['queue']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}

function Declare({ base, pg }) {
  const { t } = useTranslation()
  const say = useCheck(base)
  const answer = (free) => () => say.mutate({ path: '/declare', body: { free } })
  return (
    <div className="mt-6 max-w-160">
      <p className="lead">{t('check.link', { pg })}</p>
      <p className="mt-3">{t('check.linkWhy')}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn" disabled={say.isPending} onClick={answer(true)}>{t('check.noLink')}</button>
        <button className="btn2 tall" disabled={say.isPending} onClick={answer(false)}>{t('check.haveLink')}</button>
      </div>
      {say.isError && say.error.code !== 'conflict' && <p role="alert" className="bad mt-3">{t('settings.failed')}</p>}
    </div>
  )
}

// The frame of every check: nothing about it opens before the checker says that they have no link to the PG.
export function Check({ base, title, children }) {
  const { t } = useTranslation()
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['check', base], queryFn: () => api(`/staff/check/${base}`), retry: false })
  if (isPending) return <LoadingPage title={t('queue.title')} />
  if (error?.status === 404) return <NotFound />
  const pg = data?.pg ?? error?.details?.pg
  const name = title(pg ?? '')
  return (
    <Page title={name} className="w pt-4 pb-18">
      <Link className="lnk back" to="/staff"><Icon name="back" /><span>{t('queue.title')}</span></Link>
      <h1 className="mt-2 wrap-anywhere">{name}</h1>
      {error?.code === 'declare_first' ? <Declare base={base} pg={pg} />
        : error?.code === 'conflict' ? <><p className="lead mt-3">{t('check.conflict')}</p><Link className="btn2 mt-6" to="/staff">{t('check.toQueue')}</Link></>
          : error ? <Problem title={t('check.failed')} error={error} retry={refetch} /> : children(data)}
    </Page>
  )
}

// One saved file. Opening it is written down, with the name of the checker.
function StaffFile({ base, file }) {
  const { t } = useTranslation()
  const name = t(`proof.types.${file.type}`)
  const open = useMutation({ mutationFn: () => api(`/staff/check/${base}/files/${file.id}/link`) })
  return (
    <li className="file">
      <div><h3>{file.area ? t(`rooms.${file.area}.name`) : name}</h3>{file.about && <p className="s">{file.about}</p>}{file.lastDay && <p className="s">{t('check.lastDay')}</p>}</div>
      {!open.data ? <button type="button" className="btn2" disabled={open.isPending} aria-label={t('check.openLabel', { name: file.about ? `${name}, ${file.about}` : name })} onClick={() => open.mutate()}>{t('check.open')}</button>
        : file.kind === 'pdf' && <a className="btn2" href={open.data.url} target="_blank" rel="noreferrer">{t('proof.openPdf')}</a>}
      {open.data && file.kind === 'image' && <img className="full-pic" src={open.data.url} alt={name} />}
      {open.isError && <p role="alert" className="bad w-full">{t('proof.linkFailed')}</p>}
    </li>
  )
}

export function Files({ base, files }) {
  const { t } = useTranslation()
  const types = [...new Set(files.map((f) => f.type))]
  const [picked, setPicked] = useState(null)
  const type = types.includes(picked) ? picked : types[0]
  if (!types.length) return <p className="lead">{t('check.noFiles')}</p>
  return (
    <>
      <h2 className="sr-only">{t('check.files')}</h2>
      <div className="tabs border-b border-line" role="group" aria-label={t('check.files')}>
        {types.map((k) => <button key={k} type="button" className="tab" aria-pressed={k === type} onClick={() => setPicked(k)}>{t(`proof.types.${k}`)}</button>)}
      </div>
      <ul className="[&>li:first-child]:border-t-0">{files.filter((f) => f.type === type).map((f) => <StaffFile key={f.id} base={base} file={f} />)}</ul>
      <p className="s mt-2">{t('check.opened')}</p>
    </>
  )
}

export function Facts({ rows }) {
  return <table className="t mt-4"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row" className="w-6/10 !font-normal">{k}</th><td className="font-semibold wrap-anywhere">{v}</td></tr>)}</tbody></table>
}

// Radio buttons, a reason and one button. `problem` names what the server refused.
export function Decision({ title, name, choices, save, onSave, button, problem, free }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState(null)
  const [reason, setReason] = useState('')
  const [asked, setAsked] = useState(false)
  const short = !free?.includes(kind) && reason.trim().length < REASON
  const bad = !kind ? t('check.choose') : short ? t('check.reasonShort') : null
  const send = (e) => { e.preventDefault(); setAsked(true); if (!bad) onSave(kind, reason.trim()) }
  return (
    <form noValidate onSubmit={send}>
      <h2 className="h">{title ?? t('check.decision')}</h2>
      <div className="mt-2" role="radiogroup" aria-label={title ?? t('check.decision')}>
        {choices.map(([k, text]) => <label key={k} className="tick"><input className="ck" type="radio" name={name} checked={kind === k} onChange={() => setKind(k)} /><span>{text}</span></label>)}
      </div>
      <Field className="mt-3" label={t('check.reason')} as="textarea" maxLength={1000} hint={t('check.reasonHint')} value={reason} onChange={(e) => setReason(e.target.value)} />
      {asked && bad && <p role="alert" className="bad mt-3">{bad}</p>}
      {save.isError && !bad && <p role="alert" className="bad mt-3">{problem?.(save.error) ?? t(save.error.code === 'changed' ? 'check.changed' : 'check.saveFailed')}</p>}
      <button className="btn keep mt-4 w-full" disabled={save.isPending}>{t(save.isPending ? 'common.saving' : button ?? 'check.save')}</button>
    </form>
  )
}
