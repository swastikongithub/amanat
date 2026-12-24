import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Check, Decision, Facts, Files, flagWords, useCheck } from '../components/Check.jsx'
import { Field } from '../components/Field.jsx'
import { Replies } from '../components/Replies.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { api } from '../lib/api.js'
import { inr, showDate } from '../lib/format.js'
import { useMe } from '../lib/session.js'

function TellOwner({ base, phone }) {
  const { t } = useTranslation()
  const [how, setHow] = useState('phone')
  const [note, setNote] = useState('')
  const tell = useCheck(base)
  const send = (reached) => () => tell.mutate({ path: '/notify', body: { how, reached, note: note.trim() } })
  return (
    <div>
      <h2 className="text-part">{t('check.tell')}</h2>
      <p className="mt-1">{t('check.tellText')}</p>
      <p className="mt-3">{phone ? t('check.phone', { phone }) : t('check.noPhone')}</p>
      <Field className="mt-4" label={t('check.how')} as="select" value={how} onChange={(e) => setHow(e.target.value)} options={['phone', 'other'].map((k) => [k, t(`check.ways.${k}`)])} />
      <Field className="mt-4" label={t('check.said')} as="textarea" maxLength={500} hint={t('check.saidHint')} value={note} onChange={(e) => setNote(e.target.value)} />
      {/* Both wait for the same words. The reason is shown once, under them, and read out at each. */}
      <div className="mt-4 grid gap-3 [&>p:first-of-type]:sr-only">
        <Button className="btn w-full" busy={tell.isPending && tell.variables.body.reached} notYet={!note.trim() && t('check.saidFirst')} onClick={send(true)}>{t('check.reached')}</Button>
        <Button className="btn2 w-full" busy={tell.isPending && !tell.variables.body.reached} notYet={!note.trim() && t('check.saidFirst')} onClick={send(false)}>{t('check.notReached')}</Button>
      </div>
      {tell.isError && <p role="alert" className="bad mt-3">{t('check.saveFailed')}</p>}
    </div>
  )
}

function OwnerReceipt({ base, file }) {
  const { t } = useTranslation()
  const open = useMutation({ mutationFn: () => api(`/staff/check/${base}/owner-files/${file}/link`) })
  return (
    <>
      {open.data ? <a className="lnk" href={open.data.url} target="_blank" rel="noreferrer">{t('check.showReceipt')}</a> : <Button type="button" className="lnk" busy={open.isPending} onClick={() => open.mutate()}>{t('check.openReceipt')}</Button>}
      {open.isError && <p role="alert" className="bad">{t('proof.linkFailed')}</p>}
    </>
  )
}

// The owner sees none of the files, unless a checker chooses one and the student agrees.
function Sharing({ base, files, shared }) {
  const { t } = useTranslation()
  const ask = useCheck(base)
  const list = files.filter((f) => ['agreement', 'deposit_receipt', 'police_form'].includes(f.type))
  if (!list.length) return null
  return (
    <section className="mt-10">
      <h2>{t('check.share')}</h2>
      <p className="mt-2">{t('check.shareText')}</p>
      <ul className="mt-4">
        {list.map((f) => {
          const asked = shared.find((s) => s.file === f.id)
          const name = t(`proof.types.${f.type}`)
          return <li key={f.id} className="file"><h3>{name}</h3>{asked ? <p className="s">{t(asked.agreed === undefined ? 'check.shareAsked' : asked.agreed ? 'check.shareYes' : 'check.shareNo')}</p> : <Button type="button" className="btn2" busy={ask.isPending && ask.variables.body.files.includes(f.id)} aria-label={`${t('check.shareAsk')}: ${name}`} onClick={() => ask.mutate({ path: '/share', body: { files: [f.id] } })}>{t('check.shareAsk')}</Button>}</li>
        })}
      </ul>
      {ask.isError && <p role="alert" className="bad mt-3">{t('check.saveFailed')}</p>}
    </section>
  )
}

function CaseView({ base, data: c }) {
  const { t } = useTranslation()
  const save = useCheck(base)
  const { data: me } = useMe()
  const { findings: f } = c
  const cuts = c.cuts.map((x) => t('check.cut', { reason: x.reason, amount: inr(x.amount), answer: t(`check.answers.${x.response ?? 'open'}`) })).join('. ')
  const said = [
    [t('check.stay'), `${showDate(c.movedIn)} – ${showDate(c.movedOutOn)}`],
    [t('share.deposit'), inr(c.deposit)],
    [t('check.due'), `${showDate(c.dueOn)} (${t(c.refundDays == null ? 'check.dueDefault' : 'check.dueAgreed')})`],
    [t('check.cuts'), cuts || t('check.noCuts')],
    [t('check.owed'), inr(c.owed)],
    [t('check.returned'), c.refunds.length ? c.refunds.map((r) => t('refund.line', { amount: inr(r.amount), date: showDate(r.on) })).join(', ') : t('share.nothing')],
  ]
  const rules = [
    [t('check.rules.proven'), t(c.proven ? 'check.yes' : 'check.notYet')],
    [t('check.rules.months'), String(f.months)],
    [t('check.rules.since'), String(Math.max(0, f.daysSinceDue))],
    [t('check.rules.points'), f.points == null ? t('check.noPoints') : t(f.needed > 1 ? 'check.pointsTwo' : 'check.points', { points: Math.round(f.points) })],
    [t('check.rules.flags'), flagWords(f.flags.map((x) => x.kind), t)],
  ]
  return (
    <>
      <p className="mt-2">{t(`check.says.${c.result === 'refunded_full' ? (c.onTime ? 'onTime' : 'late') : c.result === 'refunded_part' ? 'part' : 'nothing'}`)}</p>
      <div className="two mt-8">
        <div>
          <Files base={base} files={c.files} />
          <section className="mt-10"><h2>{t('check.student')}</h2><Facts rows={said} /></section>
          <section className="mt-10"><h2>{t('check.found')}</h2><Facts rows={rules} /></section>
          {c.replies.length > 0 && <section className="mt-10"><h2>{t('replies.title')}</h2><div className="mt-4"><Replies replies={c.replies}>{(r) => r.file && <OwnerReceipt base={base} file={r.file} />}</Replies></div></section>}
          {c.claimed && <Sharing base={base} files={c.files} shared={c.shared} />}
          {c.notices.length > 0 && <section className="mt-10"><h2>{t('check.notices')}</h2><ul className="mt-4">{c.notices.map((n, i) => <li key={i} className="li"><span className="font-semibold">{t(n.reached ? 'check.reachedOn' : 'check.notReachedOn', { date: showDate(n.on) })}</span><span className="s block wrap-anywhere">{n.note}</span></li>)}</ul></section>}
        </div>
        <aside className="side">
          {!c.proven && c.state === 'submitted' ? <><h2 className="text-part">{t('check.stayFirst')}</h2><p className="mt-1">{t('check.stayFirstText')}</p><Link className="btn mt-4 w-full" to={`/staff/stays/${c.stay}`}>{t('check.toStay')}</Link></>
            : c.state === 'submitted' ? (me?.staff?.role === 'admin' ? <TellOwner base={base} phone={c.phone} /> : <><h2 className="text-part">{t('check.tell')}</h2><p className="mt-1">{t('check.adminTells')}</p></>)
              : c.state === 'owner_notified' ? <><h2 className="text-part">{t('check.waiting')}</h2><p className="mt-1">{t('check.waitingText', { date: showDate(c.replyBy) })}</p></>
                : c.state === 'in_review' || c.appealing ? (
                  <>
                    {c.appealing && <p className="note mb-5">{t('check.appeal')}</p>}
                    {c.ownerUnreached && <p className="note mb-5">{t('check.unreached')}</p>}
                    {c.myVote && <p className="note mb-5" role="status">{t('check.voted', { what: t(`check.kinds.${c.myVote}`) })}</p>}
                    <Decision name="case" save={save} choices={['counted', 'disputed', 'excluded'].map((k) => [k, t(`check.kinds.${k}`)])} onSave={(decision, reason) => save.mutate({ path: '/decide', body: { decision, reason } })} />
                  </>
                ) : <><h2 className="text-part">{t('check.decided')}</h2><p className="mt-1" role="status">{t(`check.kindsDone.${c.state}`)}</p></>}
        </aside>
      </div>
    </>
  )
}

export default function StaffCase() {
  const { t } = useTranslation()
  const { id } = useParams()
  const base = `cases/${id}`
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Check key={id} base={base} title={(pg) => t('check.caseTitle', { pg })}>{(data) => <CaseView base={base} data={data} />}</Check></StaffOnly>
}
