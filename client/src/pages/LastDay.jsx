import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Choices, Field } from '../components/Field.jsx'
import { FileButton, PHOTOS } from '../components/FileButton.jsx'
import { Money } from '../components/Money.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { PrivateImage } from '../components/PrivateImage.jsx'
import { LockedNote } from '../components/ProofState.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { todayInIndia } from '../lib/days.js'
import { inr, showDate, showDay } from '../lib/format.js'
import { DEFAULT_DAYS } from '../lib/moments.js'
import { ROOM_AREAS, isAmount, toPaise, useCase } from '../lib/stays.js'
import { stored } from '../lib/stored.js'
import { useUpload } from '../lib/upload.js'

// Cuts typed before the last day is saved. They stay in this tab only.
const draft = stored('amanat.cuts', [], 'sessionStorage')

function Shot({ stay, file, name, label, date, children }) {
  return (
    <figure>
      {file ? <PrivateImage stay={stay.id} file={file} alt={`${name}, ${label}`} className="pic aspect-4/3" /> : <div className="no-shot">{children}</div>}
      <figcaption className="mt-2"><span className="font-semibold">{label}</span>{date && `, ${date}`}</figcaption>
    </figure>
  )
}

function ComparePhoto({ stay, area }) {
  const { t } = useTranslation()
  const upload = useUpload(stay.id)
  const save = useCase(stay.id)
  const check = stay.case.checks.find((x) => x.area === area)
  const [note, setNote] = useState(check?.note ?? '')
  const name = t(`rooms.${area}.name`)
  const photos = stay.files.filter((f) => f.area === area)
  const before = photos.findLast((f) => !f.lastDay)
  const after = photos.find((f) => f.lastDay)
  const put = (changed, text) => save.mutate({ method: 'PUT', path: `checks/${area}`, body: { changed, ...(text && { note: text }) } })
  const change = (answer) => (answer === 'diff' ? put(true, note.trim()) : put(false))
  // What was just pressed shows at once, and goes back by itself if it was not saved.
  const changed = save.isPending ? save.variables.body.changed : check?.changed
  const add = (
    <FileButton accept={PHOTOS} busy={upload.isPending} label={`${t(after ? 'lastDay.again' : 'lastDay.addLast')}: ${name}`} onFile={(file) => upload.start({ file, type: 'room_photo', area, lastDay: true })}>
      {t(after ? 'lastDay.again' : 'lastDay.addLast')}
    </FileButton>
  )
  return (
    <>
      <div className="pair mt-6">
        <Shot stay={stay} file={before} name={name} label={t('lastDay.first')} date={before && showDay(before.uploadedAt)}><p>{t('lastDay.noFirst')}</p></Shot>
        <Shot stay={stay} file={after} name={name} label={t('lastDay.last')} date={after && showDay(after.uploadedAt)}>{add}</Shot>
      </div>
      <UploadStatus upload={upload} label={name} />
      {after && <div className="mt-4">{add}</div>}
      <Choices
        className="mt-6" equal label={t('lastDay.changed')} options={[['same', t('lastDay.same')], ['diff', t('lastDay.diff')]]}
        value={changed === undefined ? null : changed ? 'diff' : 'same'} onChange={change}
      />
      {check?.changed && (
        <form className="mt-5 flex max-w-146 flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); put(true, note.trim()) }}>
          <Field className="flex-[1_1_260px]" label={t('lastDay.what')} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          <Button className="btn2" busy={save.isPending} notYet={note.trim() === (check.note ?? '') && t(check.note ? 'lastDay.noteSaved' : 'lastDay.noteFirst')}>{t('lastDay.saveNote')}</Button>
        </form>
      )}
      {save.isError && <p role="alert" className="bad mt-3">{t('lastDay.notSaved')}</p>}
    </>
  )
}

function Cuts({ cuts, onChange, busy }) {
  const { t } = useTranslation()
  const about = useId()
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ reason: '', amount: '' })
  const [asked, setAsked] = useState(false)
  const noReason = !form.reason.trim()
  const noAmount = !isAmount(form.amount)
  const wrong = asked && (noReason || noAmount)
  // One sentence for both fields. Only the one that is wrong is marked.
  const mark = (bad) => (asked && bad ? { 'aria-invalid': true, 'aria-describedby': about } : {})
  const answer = (i, response) => onChange(cuts.map((c, j) => (j === i ? { ...c, response } : c)))
  const add = (e) => {
    e.preventDefault()
    setAsked(true)
    if (noReason || noAmount) return
    onChange([...cuts, { reason: form.reason.trim(), amount: toPaise(form.amount) }])
    setForm({ reason: '', amount: '' }); setAdding(false); setAsked(false)
  }
  return (
    <section className="part">
      <h2>{t('lastDay.cuts')}</h2>
      <p className="lead">{t('lastDay.cutsText')}</p>
      {cuts.length ? (
        <ul className="mt-4">
          {cuts.map((c, i) => (
            <li key={i} className="file">
              <div><h3 className="wrap-anywhere">{c.reason}</h3><p className="s">{inr(c.amount)}</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <Choices quiet label={c.reason} options={[['accepted', t('lastDay.fair')], ['refused', t('lastDay.unfair')]]} value={c.response} disabled={busy} onChange={(response) => answer(i, response)} />
                <Pane aria-label={t('lastDay.removeLabel', { reason: c.reason })} busy={busy} onClick={() => onChange(cuts.filter((_, j) => j !== i))}>{t('lastDay.remove')}</Pane>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="s mt-4">{t('lastDay.noCuts')}</p>}
      {adding ? (
        <form noValidate onSubmit={add}>
          <div className="mt-5 flex flex-wrap items-end gap-3">
            <Field className="flex-[2_1_220px]" label={t('lastDay.whatFor')} maxLength={120} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} {...mark(noReason)} />
            <Field className="flex-[1_1_120px]" label={t('lastDay.amount')} as={Money} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} {...mark(noAmount)} />
            <Button className="btn2">{t('lastDay.addIt')}</Button>
          </div>
          {wrong && <p id={about} role="alert" className="bad mt-2">{t('lastDay.badCut')}</p>}
        </form>
      ) : <Pane className="mt-4" onClick={() => setAdding(true)}>{t(cuts.length ? 'lastDay.another' : 'lastDay.addCut')}</Pane>}
    </section>
  )
}

function LastDayView({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const areas = ROOM_AREAS.filter((area) => stay.files.some((f) => f.area === area && !f.lastDay))
  const list = areas.length ? areas : ROOM_AREAS
  const [area, setArea] = useState(list[0])
  const typed = draft.use()
  const save = useCase(stay.id)
  const today = todayInIndia()
  const [on, setOn] = useState(c.movedOutOn ?? (c.leaveOn && c.leaveOn <= today ? c.leaveOn : today))
  const cuts = c.movedOutOn ? c.cuts : typed
  const accepted = cuts.filter((x) => x.response === 'accepted').reduce((sum, x) => sum + x.amount, 0)
  const refundDays = stay.refundDays ?? DEFAULT_DAYS
  const wrong = !on || on > today || on < stay.movedIn
  // Before the last day is saved, cuts wait in this tab. After it, each change is saved at once.
  const changeCuts = (next) => (c.movedOutOn ? save.mutate({ method: 'PUT', path: 'cuts', body: { cuts: next } }) : draft.set(next))
  const leave = () => save.mutate({ method: 'PUT', path: 'moved-out', body: { on, cuts } }, { onSuccess: () => draft.clear() })
  const sums = [[t('lastDay.deposit'), inr(stay.deposit)], [t('lastDay.accepted'), inr(accepted)], ...(c.dueOn ? [[t('lastDay.due'), showDate(c.dueOn)]] : [])]
  return (
    <Page title={t('lastDay.title')}>
      <div className="split">
        <div>
          <h1>{t('lastDay.title')}</h1>
          <LockedNote stay={stay} />
          <section className="mt-8">
            <h2>{t('lastDay.compare')}</h2>
            {!areas.length && <p className="lead mt-2">{t('lastDay.noAreas')}</p>}
            <Choices className="mt-4" quiet label={t('lastDay.photo')} options={list.map((a) => [a, t(`rooms.${a}.name`)])} value={area} onChange={setArea} />
            <ComparePhoto key={area} stay={stay} area={area} />
          </section>
          <Cuts cuts={cuts} onChange={changeCuts} busy={save.isPending} />
        </div>
        <Night label={t('lastDay.owe')}>
          <h2 className="text-part">{t('lastDay.owe')}</h2>
          <p className="sum mt-1" aria-live="polite">{inr(Math.max(0, stay.deposit - accepted))}</p>
          <dl className="facts-of mt-3">{sums.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          {save.isError && <p role="alert" className="bad mt-4">{t('lastDay.failed')}</p>}
          {c.movedOutOn ? (
            <>
              <p className="mt-4" role="status">{t('lastDay.done', { date: showDate(c.movedOutOn) })}</p>
              <Link className="btn mt-5 w-full" to="/me/refund">{t('lastDay.next')}</Link>
              {['moved_out', 'refund_due'].includes(c.state) && <Pane className="mt-3" busy={save.isPending} onClick={() => save.mutate({ method: 'DELETE', path: 'moved-out' })}>{t('lastDay.undo')}</Pane>}
            </>
          ) : (
            <>
              <Field className="mt-5" label={t('lastDay.on')} type="date" min={stay.movedIn} max={today} value={on} onChange={(e) => setOn(e.target.value)} error={wrong ? t('lastDay.badDate') : undefined} />
              <Button className="btn mt-5 w-full" busy={save.isPending} notYet={wrong && t('lastDay.dayFirst')} onClick={leave}>{refundDays ? t('lastDay.save', { count: refundDays }) : t('lastDay.sameDay')}</Button>
            </>
          )}
        </Night>
      </div>
    </Page>
  )
}

export default function LastDay() {
  const { t } = useTranslation()
  return <StudentOnly title={t('lastDay.title')}>{() => <StayPage title={t('lastDay.title')} failed={t('deposit.failed')} needsDeposit>{(stay) => <LastDayView key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
