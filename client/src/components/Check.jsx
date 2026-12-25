import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../lib/api.js'
import NotFound from '../pages/NotFound.jsx'
import { Button } from './Button.jsx'
import { Choices, Field } from './Field.jsx'
import { Page } from './Page.jsx'
import { Pane } from './Pane.jsx'
import { Problem } from './Problem.jsx'
import { LoadingPage, useLoading } from './Loading.jsx'

const REASON = 10

// "In another account" already says that it is in another stay.
export const flagWords = (kinds, t) => (kinds.length ? kinds.filter((k) => k !== 'same_file' || !kinds.includes('shared_by_accounts')).map((k) => t(`queue.flags.${k}`)).join('. ') : t('queue.noFlags'))

// Two papers of the same kind get a number, or nobody knows which one was opened or marked.
export function fileName(file, files, t) {
  const name = t(`proof.types.${file.type}`)
  const same = files.filter((f) => f.type === file.type)
  return file.area || file.about || same.length < 2 ? name : `${name}, ${same.findIndex((f) => f.id === file.id) + 1}`
}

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
      {/* Both look the same, so that neither is suggested. */}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button className="btn2" busy={say.isPending && say.variables.body.free} onClick={answer(true)}>{t('check.noLink')}</Button>
        <Button className="btn2" busy={say.isPending && !say.variables.body.free} onClick={answer(false)}>{t('check.haveLink')}</Button>
      </div>
      {say.isError && say.error.code !== 'conflict' && <p role="alert" className="bad mt-3">{t('settings.failed')}</p>}
    </div>
  )
}

// The frame of every check: nothing about it opens before the checker says that they have no link to the PG.
export function Check({ base, title, children }) {
  const { t } = useTranslation()
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['check', base], queryFn: () => api(`/staff/check/${base}`), retry: false })
  if (useLoading(isPending)) return <LoadingPage title={t('queue.title')} />
  if (error?.status === 404) return <NotFound />
  const pg = data?.pg ?? error?.details?.pg
  const name = title(pg ?? '')
  return (
    <Page title={name} className="w pt-4 pb-18">
      <Pane quiet arrow="back" to="/staff">{t('queue.title')}</Pane>
      <h1 className="mt-2 wrap-anywhere">{name}</h1>
      {error?.code === 'declare_first' ? <Declare base={base} pg={pg} />
        : error?.code === 'conflict' ? <><p className="lead mt-3">{t('check.conflict')}</p><Link className="btn2 mt-6" to="/staff">{t('check.toQueue')}</Link></>
          : error ? <Problem small title={t('check.failed')} error={error} retry={refetch} /> : children(data)}
    </Page>
  )
}

// One saved file. Opening it is written down, with the name of the checker.
function StaffFile({ base, file, name }) {
  const { t } = useTranslation()
  const open = useMutation({ mutationFn: () => api(`/staff/check/${base}/files/${file.id}/link`) })
  return (
    <li className="file">
      <div><h3>{file.area ? t(`rooms.${file.area}.name`) : name}</h3>{file.about && <p className="s">{file.about}</p>}{file.lastDay && <p className="s">{t('check.lastDay')}</p>}</div>
      {!open.data ? <Pane busy={open.isPending} aria-label={t('check.openLabel', { name: file.about ? `${name}, ${file.about}` : name })} onClick={() => open.mutate()}>{t('check.open')}</Pane>
        : file.kind === 'pdf' && <Pane arrow="next" href={open.data.url} target="_blank" rel="noreferrer">{t('proof.openPdf')}</Pane>}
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
      <Choices quiet label={t('check.files')} options={types.map((k) => [k, t(`proof.types.${k}`)])} value={type} onChange={setPicked} />
      <ul className="mt-3">{files.filter((f) => f.type === type).map((f) => <StaffFile key={f.id} base={base} file={f} name={fileName(f, files, t)} />)}</ul>
      <p className="s mt-2">{t('check.opened')}</p>
    </>
  )
}

export function Facts({ rows }) {
  return <table className="t mt-4"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row" className="w-6/10 !font-normal">{k}</th><td className="font-semibold wrap-anywhere">{v}</td></tr>)}</tbody></table>
}

// A person looked at one paper, month or account and found it right. Nothing is marked before that press.
export function Mark({ on, onChange, label, children }) {
  return <Pane tick aria-pressed={on} aria-label={label} onClick={() => onChange(!on)}>{children}</Pane>
}

// What comes first or what is over already, in words.
export function Told({ title, text, now, children }) {
  return <><h2 className="text-part">{title}</h2><p className="mt-1" role={now ? 'status' : undefined}>{text}</p>{children}</>
}

// The choice, a reason and one button. `problem` names what the server refused.
export function Decision({ title, choices, save, onSave, problem, free }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState(null)
  const [reason, setReason] = useState('')
  const [asked, setAsked] = useState(false)
  const short = kind && !free?.includes(kind) && reason.trim().length < REASON
  const send = (e) => { e.preventDefault(); setAsked(true); if (kind && !short) onSave(kind, reason.trim()) }
  return (
    <form noValidate onSubmit={send}>
      <h2 className="text-part">{title ?? t('check.decision')}</h2>
      <Choices className="below mt-4" quiet label={title ?? t('check.decision')} options={choices} value={kind} onChange={setKind} />
      {asked && !kind && <p role="alert" className="bad mt-2">{t('check.choose')}</p>}
      <Field className="mt-5" label={t('check.reason')} as="textarea" maxLength={1000} hint={t('check.reasonHint')} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={(asked && short) || undefined} />
      {asked && short && <p role="alert" className="bad mt-2">{t('check.reasonShort')}</p>}
      {save.isError && kind && !short && <p role="alert" className="bad mt-3">{problem?.(save.error) ?? t(save.error.code === 'changed' ? 'check.changed' : 'check.saveFailed')}</p>}
      <Button className="btn mt-5 w-full" busy={save.isPending}>{t('check.save')}</Button>
    </form>
  )
}
