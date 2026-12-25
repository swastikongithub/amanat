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
import { useAtOnce } from '../lib/atOnce.js'
import { todayInIndia } from '../lib/days.js'
import { inr, showDate, showDay } from '../lib/format.js'
import { DEFAULT_DAYS } from '../lib/moments.js'
import { ROOM_AREAS, isAmount, toPaise, useCase } from '../lib/stays.js'
import { stored } from '../lib/stored.js'
import { useUpload } from '../lib/upload.js'

// Cuts typed before the last day is saved, for each record. They stay in this tab only.
const drafts = stored('amanat.cuts', {}, 'sessionStorage')
function useDraft(stay) {
  const cuts = drafts.use()[stay]
  return { cuts, set: (next) => drafts.set((all) => ({ ...all, [stay]: next })), clear: () => drafts.set(({ [stay]: _, ...rest }) => rest) }
}

function Shot({ stay, file, name, label, date, children }) {
  return (
    <figure>
      {file ? <PrivateImage stay={stay.id} file={file} alt={`${name}, ${label}`} className="pic aspect-4/3" /> : <div className="no-shot">{children}</div>}
      <figcaption className="mt-2"><span className="block font-semibold">{label}</span>{date && <span className="s">{date}</span>}</figcaption>
    </figure>
  )
}

function ComparePhoto({ stay, area, typed, onType }) {
  const { t } = useTranslation()
  const upload = useUpload(stay.id)
  const save = useCase(stay.id)
  const check = stay.case.checks.find((x) => x.area === area)
  const note = typed ?? check?.note ?? ''
  const name = t(`rooms.${area}.name`)
  const photos = stay.files.filter((f) => f.area === area)
  const before = photos.findLast((f) => !f.lastDay)
  const after = photos.find((f) => f.lastDay)
  const [changed, show] = useAtOnce(check?.changed)
  const answer = (now) => show(now, save.mutateAsync({ method: 'PUT', path: `checks/${area}`, body: { changed: now, ...(now && note.trim() && { note: note.trim() }) } }))
  const add = (
    <FileButton accept={PHOTOS} busy={upload.isPending} label={`${t(after ? 'lastDay.again' : 'lastDay.addLast')}: ${name}`} onFile={(file) => upload.start({ file, type: 'room_photo', area, lastDay: true })}>
      {t(after ? 'lastDay.again' : 'lastDay.addLast')}
    </FileButton>
  )
  return (
    <>
      <div className="both mt-6">
        <Shot stay={stay} file={before} name={name} label={t('lastDay.first')} date={before && showDay(before.uploadedAt)}><p>{t('lastDay.noFirst')}</p></Shot>
        <Shot stay={stay} file={after} name={name} label={t('lastDay.last')} date={after && showDay(after.uploadedAt)}>{add}</Shot>
      </div>
      <UploadStatus upload={upload} label={name} />
      {after && <div className="mt-4">{add}</div>}
      <Choices
        className="mt-6" equal label={t('lastDay.changed')} options={[[false, t('lastDay.same')], [true, t('lastDay.diff')]]} value={changed} onChange={answer}
      />
      {check?.changed && (
        <form className="mt-5 flex max-w-146 flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); answer(true) }}>
          <Field className="flex-[1_1_260px]" label={t('lastDay.what')} maxLength={500} value={note} onChange={(e) => onType(e.target.value)} />
          <Button className="btn2" busy={save.isPending} notYet={note.trim() === (check.note ?? '') && t(check.note ? 'lastDay.noteSaved' : 'lastDay.noteFirst')}>{t('lastDay.saveNote')}</Button>
        </form>
      )}
      {save.isError && <p role="alert" className="bad mt-3">{t('lastDay.notSaved')}</p>}
    </>
  )
}

function Cuts({ cuts, onChange, onAdd, busy, failed }) {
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
    // What they typed goes away only when it is saved.
    onAdd([...cuts, { reason: form.reason.trim(), amount: toPaise(form.amount) }])
      .then(() => { setForm({ reason: '', amount: '' }); setAdding(false); setAsked(false) }, () => {})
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
                <Choices quiet label={c.reason} options={[['accepted', t('lastDay.fair')], ['refused', t('lastDay.unfair')]]} value={c.response} onChange={(response) => answer(i, response)} />
                <Pane aria-label={t('lastDay.removeLabel', { reason: c.reason })} onClick={() => onChange(cuts.filter((_, j) => j !== i))}>{t('lastDay.remove')}</Pane>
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
            <Button className="btn2" busy={busy}>{t('lastDay.addIt')}</Button>
          </div>
          {wrong && <p id={about} role="alert" className="bad mt-2">{t('lastDay.badCut')}</p>}
        </form>
      ) : <Pane className="mt-4" onClick={() => setAdding(true)}>{t(cuts.length ? 'lastDay.another' : 'lastDay.addCut')}</Pane>}
      {failed && <p role="alert" className="bad mt-3">{t(adding ? 'lastDay.failed' : 'lastDay.notSaved')}</p>}
    </section>
  )
}

function LastDayView({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const areas = ROOM_AREAS.filter((area) => stay.files.some((f) => f.area === area && !f.lastDay))
  const list = areas.length ? areas : ROOM_AREAS
  const [area, setArea] = useState(list[0])
  const [notes, setNotes] = useState({})
  const draft = useDraft(stay.id)
  const save = useCase(stay.id)
  const saveCuts = useCase(stay.id)
  const today = todayInIndia()
  const [on, setOn] = useState(c.movedOutOn ?? (c.leaveOn && c.leaveOn <= today ? c.leaveOn : today))
  // Before the last day is saved, cuts wait in this tab. After it, each change is saved at once.
  const [cuts, show] = useAtOnce(c.movedOutOn ? c.cuts : draft.cuts ?? c.cuts)
  const keep = (next) => (c.movedOutOn ? saveCuts.mutateAsync({ method: 'PUT', path: 'cuts', body: { cuts: next } }) : Promise.resolve(draft.set(next)))
  const accepted = cuts.filter((x) => x.response === 'accepted').reduce((sum, x) => sum + x.amount, 0)
  const refundDays = stay.refundDays ?? DEFAULT_DAYS
  const wrong = !on || on > today || on < stay.movedIn
  const leave = () => save.mutate({ method: 'PUT', path: 'moved-out', body: { on, cuts } }, { onSuccess: () => draft.clear() })
  const back = c.returned ?? 0
  const sums = [[t('lastDay.deposit'), inr(stay.deposit)], [t('lastDay.accepted'), inr(accepted)], ...(back ? [[t('share.returned'), inr(back)]] : []), ...(c.dueOn ? [[t('lastDay.due'), showDate(c.dueOn)]] : [])]
  return (
    <Page title={t('lastDay.title')}>
      <div className="two split">
        <div>
          <h1>{t('lastDay.title')}</h1>
          <LockedNote stay={stay} />
          <section className="mt-8">
            <h2>{t('lastDay.compare')}</h2>
            {!areas.length && <p className="lead mt-2">{t('lastDay.noAreas')}</p>}
            <Choices className="mt-4" quiet label={t('lastDay.photo')} options={list.map((a) => [a, t(`rooms.${a}.name`)])} value={area} onChange={setArea} />
            <ComparePhoto key={area} stay={stay} area={area} typed={notes[area]} onType={(text) => setNotes({ ...notes, [area]: text })} />
          </section>
          <Cuts cuts={cuts} onChange={(next) => show(next, keep(next))} onAdd={keep} busy={saveCuts.isPending} failed={saveCuts.isError} />
        </div>
        <Night label={t('lastDay.owe')}>
          <h2 className="text-part">{t('lastDay.owe')}</h2>
          <p className="sum mt-1" aria-live="polite">{inr(Math.max(0, stay.deposit - accepted - back))}</p>
          <dl className="facts-of mt-3">{sums.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          {save.isError && <p role="alert" className="bad mt-4">{t('lastDay.failed')}</p>}
          {c.movedOutOn ? (
            <>
              <p className="mt-4" role="status">{t('lastDay.done', { date: showDate(c.movedOutOn) })}</p>
              <Link className="btn mt-5 w-full" to="/me/refund">{t('lastDay.next')}</Link>
              {['moved_out', 'refund_due'].includes(c.state) && <Pane className="mt-3" busy={save.isPending} onClick={() => { draft.clear(); save.mutate({ method: 'DELETE', path: 'moved-out' }) }}>{t('lastDay.undo')}</Pane>}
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
