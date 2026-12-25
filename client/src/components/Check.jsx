import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../lib/api.js'
import { useFileLink } from '../lib/fileLink.js'
import { fileName } from '../lib/files.js'
import { inr, showDate } from '../lib/format.js'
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
      <h2 className="wrap-anywhere">{t('check.link', { pg })}</h2>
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
  const name = pg ? title(pg) : t('queue.title')
  return (
    <Page title={name} className="w pt-4 pb-18">
      <Pane quiet arrow="back" to="/staff">{t('queue.title')}</Pane>
      <h1 className="mt-2 wrap-anywhere">{name}</h1>
      {error?.code === 'declare_first' ? <Declare base={base} pg={pg} />
        : error?.code === 'conflict' ? <><p className="lead mt-3">{t('check.conflict')}</p><Link className="btn2 mt-6" to="/staff">{t('check.toQueue')}</Link></>
          : data ? children(data) : <Problem small title={t('check.failed')} error={error} retry={refetch} />}
    </Page>
  )
}

const list = new Intl.ListFormat('en-GB')
const SHOW = { paid: inr, deposit: inr, paidOn: showDate, movedIn: showDate }

// What the student typed, beside what a computer read in the open file. It makes mistakes, so it only says where to look.
// The facts and the room for the longest sentence stand there at once, so the buttons below stay where they are when the answer comes.
function Reading({ path, link, facts, pdf }) {
  const { t } = useTranslation()
  const { data, isError, error } = useQuery({ queryKey: ['reading', path, facts], queryFn: () => api(`${path}/reading${new URL(link, window.location).search}`), staleTime: Infinity, retry: false })
  const show = (f, value) => SHOW[f.kind]?.(value) ?? value
  const said = (f) => {
    if (f.found === 'other') return t('check.read.other', { list: list.format(f.read.map((value) => show(f, value))) })
    return f.found === 'no' ? t('check.read.no') : <span className="font-normal text-soft">{t(isError ? 'check.read.nothing' : f.found ? 'check.read.yes' : 'check.read.wait')}</span>
  }
  return (
    <div className="mt-4 w-full">
      <div className="grid *:[grid-area:1/1]">
        <p role="status" className={`self-end ${data?.aadhaar ? 'font-semibold' : ''}`}>{t(error?.status === 404 ? 'check.read.old' : isError ? 'check.read.failed' : !data ? 'check.read.reading' : data.aadhaar ? 'check.read.aadhaar' : 'check.read.done')}</p>
        <p aria-hidden="true" className="invisible font-semibold">{t('check.read.aadhaar')}</p>
      </div>
      <p className="s">{t('check.read.note')}{pdf && ` ${t('check.read.pages')}`}</p>
      <Facts rows={(data?.facts ?? facts).map((f) => [t(`check.read.${f.kind}`, { value: show(f, f.value) }), said(f)])} />
    </div>
  )
}

// One saved file. Opening it is written down, with the name of the checker.
function StaffFile({ base, file, name }) {
  const { t } = useTranslation()
  const path = `/staff/check/${base}/files/${file.id}`
  const open = useFileLink(`${path}/link`, file.kind === 'image')
  return (
    <li className="file">
      <div><h3>{file.area ? t(`rooms.${file.area}.name`) : name}</h3>{file.about && <p className="s">{file.about}</p>}{file.lastDay && <p className="s">{t('check.lastDay')}</p>}</div>
      {!open.data ? <Pane busy={open.isPending} aria-label={t('check.openLabel', { name: file.about ? `${name}, ${file.about}` : name })} onClick={() => open.mutate()}>{t('check.open')}</Pane>
        : file.kind === 'pdf' && <Pane arrow="next" href={open.data.url} target="_blank" rel="noreferrer">{t('proof.openPdf')}</Pane>}
      {open.data && file.kind === 'image' && <img className="full-pic" src={open.data.url} alt={name} />}
      {open.data && file.facts && <Reading path={path} link={open.data.url} facts={file.facts} pdf={file.kind === 'pdf'} />}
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
  return <table className="t mt-4"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row" className="w-6/10 !font-normal wrap-anywhere">{k}</th><td className="font-semibold wrap-anywhere">{v}</td></tr>)}</tbody></table>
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
