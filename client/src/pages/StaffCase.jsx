import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Check, Decision, Facts, Files, Told, flagWords, useCheck } from '../components/Check.jsx'
import { Choices, Field } from '../components/Field.jsx'
import { Night } from '../components/Night.jsx'
import { Pane } from '../components/Pane.jsx'
import { Replies } from '../components/Replies.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { useFileLink } from '../lib/fileLink.js'
import { fileName } from '../lib/files.js'
import { inr, showDate } from '../lib/format.js'
import { useMe } from '../lib/session.js'
import { newId } from '../lib/stays.js'

function TellOwner({ base, phone }) {
  const { t } = useTranslation()
  const [how, setHow] = useState(null)
  const [note, setNote] = useState('')
  const tell = useCheck(base)
  const call = useRef({})
  // One call keeps its ID until it is saved, also when its answer was lost. Two tries that failed pass the owner over.
  const send = (reached) => () => {
    if (call.current.how !== how || call.current.reached !== reached) call.current = { id: newId(), how, reached }
    tell.mutate({ path: '/notify', body: { ...call.current, note: note.trim() } }, { onSuccess: () => { call.current = {}; setNote((now) => (now === note ? '' : now)) } })
  }
  const first = !how ? t('check.howFirst') : !note.trim() && t('check.saidFirst')
  return (
    <div>
      <h2 className="text-part">{t('check.tell')}</h2>
      <p className="mt-1">{t('check.tellText')}</p>
      <p className="mt-3">{phone ? t('check.phone', { phone }) : t('check.noPhone')}</p>
      <Choices className="below mt-5" label={t('check.how')} value={how} onChange={setHow} options={['phone', 'other'].map((k) => [k, t(`check.ways.${k}`)])} />
      <Field className="mt-5" label={t('check.said')} as="textarea" maxLength={500} hint={t('check.saidHint')} value={note} onChange={(e) => setNote(e.target.value)} />
      {/* Both wait for the same words. The reason is shown once, under them, and read out at each. */}
      <div className="mt-5 grid gap-3 [&>p:first-of-type]:sr-only">
        <Button className="btn w-full" busy={tell.isPending && tell.variables.body.reached} notYet={first} onClick={send(true)}>{t('check.reached')}</Button>
        <Button className="btn2 w-full" busy={tell.isPending && !tell.variables.body.reached} notYet={first} onClick={send(false)}>{t('check.notReached')}</Button>
      </div>
      {tell.isError && <p role="alert" className="bad mt-3">{t('check.saveFailed')}</p>}
    </div>
  )
}

function OwnerReceipt({ base, file }) {
  const { t } = useTranslation()
  const open = useFileLink(`/staff/check/${base}/owner-files/${file}/link`)
  return (
    <>
      {open.data ? <Pane className="mt-3" arrow="next" href={open.data.url} target="_blank" rel="noreferrer">{t('check.showReceipt')}</Pane>
        : <Pane className="mt-3" busy={open.isPending} onClick={() => open.mutate()}>{t('check.openReceipt')}</Pane>}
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
          const name = fileName(f, files, t)
          const waits = ask.isPending && ask.variables.body.files.includes(f.id)
          return (
            <li key={f.id} className="file">
              <h3>{name}</h3>
              {asked ? <p className="s">{t(asked.agreed === undefined ? 'check.shareAsked' : asked.agreed ? 'check.shareYes' : 'check.shareNo')}</p>
                : <Pane busy={waits} aria-label={`${t('check.shareAsk')}: ${name}`} onClick={() => ask.mutate({ path: '/share', body: { files: [f.id] } })}>{t('check.shareAsk')}</Pane>}
            </li>
          )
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
    [t('check.stay'), t('share.range', { from: showDate(c.movedIn), to: showDate(c.movedOutOn) })],
    [t('share.deposit'), inr(c.deposit)],
    [t('check.due'), `${showDate(c.dueOn)} (${t(c.refundDays == null ? 'check.dueDefault' : 'check.dueAgreed')})`],
    [t('check.cuts'), cuts || t('check.noCuts')],
    [t('check.owed'), inr(c.owed)],
    [t('check.returned'), c.refunds.length ? c.refunds.map((r) => t('refund.line', { amount: inr(r.amount), date: showDate(r.on) })).join(', ') : t('share.nothing')],
  ]
  const step = !c.proven && c.state === 'submitted' ? 'stayFirst' : c.state === 'submitted' ? 'tell' : c.state === 'owner_notified' ? 'waiting' : c.state === 'in_review' || c.appealing ? 'decision' : 'decided'
  const title = t(`check.${step}`)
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
        <Night label={title}>
          {step === 'stayFirst' && <Told title={title} text={t('check.stayFirstText')}><Link className="btn mt-5 w-full" to={`/staff/stays/${c.stay}`}>{t('check.toStay')}</Link></Told>}
          {step === 'tell' && (me?.staff?.role === 'admin' ? <TellOwner base={base} phone={c.phone} /> : <Told title={title} text={t('check.adminTells')} />)}
          {step === 'waiting' && <Told title={title} text={t('check.waitingText', { date: showDate(c.replyBy) })} />}
          {step === 'decision' && (
            <>
              {c.appealing && <p className="mb-5">{t('check.appeal')}</p>}
              {c.ownerUnreached && <p className="mb-5">{t('check.unreached')}</p>}
              {c.myVote && <p className="mb-5" role="status">{t('check.voted', { what: t(`check.kinds.${c.myVote}`) })}</p>}
              <Decision save={save} choices={['counted', 'disputed', 'excluded'].map((k) => [k, t(`check.kinds.${k}`)])} onSave={(decision, reason) => save.mutate({ path: '/decide', body: { decision, reason } })} />
            </>
          )}
          {step === 'decided' && <Told now title={title} text={t(`check.kindsDone.${c.state}`)} />}
        </Night>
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
