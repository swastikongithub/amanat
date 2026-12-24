import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Choices, Field } from '../components/Field.jsx'
import { FileButton, PHOTOS } from '../components/FileButton.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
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
      {file ? <PrivateImage stay={stay.id} file={file} alt={`${name}, ${label}`} className="pic aspect-4/3" /> : <div className="pic aspect-4/3 grid place-items-center p-4 text-center">{children}</div>}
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
  const add = (className) => (
    <FileButton className={className} accept={PHOTOS} busy={upload.isPending} label={`${t(after ? 'lastDay.again' : 'lastDay.addLast')}: ${name}`} onFile={(file) => upload.start({ file, type: 'room_photo', area, lastDay: true })}>
      {t(after ? 'lastDay.again' : 'lastDay.addLast')}
    </FileButton>
  )
  return (
    <>
      <div className="g2 mt-6">
        <Shot stay={stay} file={before} name={name} label={t('lastDay.first')} date={before && showDay(before.uploadedAt)}><p>{t('lastDay.noFirst')}</p></Shot>
        <Shot stay={stay} file={after} name={name} label={t('lastDay.last')} date={after && showDay(after.uploadedAt)}>{add('btn2')}</Shot>
      </div>
      <UploadStatus upload={upload} label={name} />
      <div role="group" aria-label={t('lastDay.changed')} className="mt-5 flex flex-wrap items-center gap-3">
        <Button className="btn2" aria-pressed={check?.changed === false} busy={save.isPending && !save.variables.body.changed} onClick={() => put(false)}>{t('lastDay.same')}</Button>
        <Button className="btn2" aria-pressed={check?.changed === true} busy={save.isPending && save.variables.body.changed} onClick={() => put(true, note.trim())}>{t('lastDay.diff')}</Button>
        {after && add('lnk')}
      </div>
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
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ reason: '', amount: '' })
  const [asked, setAsked] = useState(false)
  const good = form.reason.trim() && isAmount(form.amount)
  const answer = (i, response) => onChange(cuts.map((c, j) => (j === i ? { ...c, response } : c)))
  const add = (e) => {
    e.preventDefault()
    setAsked(true)
    if (!good) return
    onChange([...cuts, { reason: form.reason.trim(), amount: toPaise(form.amount) }])
    setForm({ reason: '', amount: '' }); setAdding(false); setAsked(false)
  }
  return (
    <section>
      <h2>{t('lastDay.cuts')}</h2>
      <p className="mt-3">{t('lastDay.cutsText')}</p>
      {cuts.length ? (
        <ul className="mt-5">
          {cuts.map((c, i) => (
            <li key={i} className="file">
              <div><h3 className="wrap-anywhere">{c.reason}</h3><p className="s">{inr(c.amount)}</p></div>
              <div role="group" aria-label={c.reason} className="flex flex-wrap items-center gap-2">
                <Button className="btn2" aria-pressed={c.response === 'accepted'} busy={busy} onClick={() => answer(i, 'accepted')}>{t('lastDay.fair')}</Button>
                <Button className="btn2" aria-pressed={c.response === 'refused'} busy={busy} onClick={() => answer(i, 'refused')}>{t('lastDay.unfair')}</Button>
                <Button className="lnk ml-2" aria-label={t('lastDay.removeLabel', { reason: c.reason })} busy={busy} onClick={() => onChange(cuts.filter((_, j) => j !== i))}>{t('lastDay.remove')}</Button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="s mt-4">{t('lastDay.noCuts')}</p>}
      {adding ? (
        <form noValidate onSubmit={add}>
          <div className="mt-5 flex flex-wrap items-end gap-3">
            <Field className="flex-[2_1_220px]" label={t('lastDay.whatFor')} maxLength={120} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            <Field className="flex-[1_1_120px]" label={t('lastDay.amount')} as={Money} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <button className="btn2">{t('lastDay.addIt')}</button>
          </div>
          {asked && !good && <p role="alert" className="bad mt-2">{t('lastDay.badCut')}</p>}
        </form>
      ) : <button className="lnk mt-2" onClick={() => setAdding(true)}>{t(cuts.length ? 'lastDay.another' : 'lastDay.addCut')}</button>}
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
  return (
    <Page title={t('lastDay.title')}>
      <h1>{t('lastDay.title')}</h1>
      <LockedNote stay={stay} />
      <section className="mt-8">
        <h2>{t('lastDay.compare')}</h2>
        {!areas.length && <p className="mt-3">{t('lastDay.noAreas')}</p>}
        <Choices className="mt-4" quiet label={t('lastDay.photo')} options={list.map((a) => [a, t(`rooms.${a}.name`)])} value={area} onChange={setArea} />
        <ComparePhoto key={area} stay={stay} area={area} />
      </section>
      <div className="two mt-14">
        <Cuts cuts={cuts} onChange={changeCuts} busy={save.isPending} />
        <aside className="side">
          <h3>{t('lastDay.owe')}</h3>
          <p className="sum mt-2" aria-live="polite">{inr(Math.max(0, stay.deposit - accepted))}</p>
          <dl className="kv mt-4">
            <dt>{t('lastDay.deposit')}</dt><dd>{inr(stay.deposit)}</dd>
            <dt>{t('lastDay.accepted')}</dt><dd>{inr(accepted)}</dd>
            {c.dueOn && <><dt>{t('lastDay.due')}</dt><dd>{showDate(c.dueOn)}</dd></>}
          </dl>
          {save.isError && <p role="alert" className="bad mt-4">{t('lastDay.failed')}</p>}
          {c.movedOutOn ? (
            <>
              <p className="note mt-5" role="status">{t('lastDay.done', { date: showDate(c.movedOutOn) })}</p>
              <Link className="btn mt-4 w-full" to="/me/refund">{t('lastDay.next')}</Link>
              {['moved_out', 'refund_due'].includes(c.state) && <Button className="lnk mt-2" busy={save.isPending} onClick={() => save.mutate({ method: 'DELETE', path: 'moved-out' })}>{t('lastDay.undo')}</Button>}
            </>
          ) : (
            <>
              <Field className="mt-5" label={t('lastDay.on')} type="date" min={stay.movedIn} max={today} value={on} onChange={(e) => setOn(e.target.value)} error={wrong ? t('lastDay.badDate') : undefined} />
              <Button className="btn mt-4 mb-2 w-full" busy={save.isPending} notYet={wrong && t('lastDay.dayFirst')} onClick={leave}>{refundDays ? t('lastDay.save', { count: refundDays }) : t('lastDay.sameDay')}</Button>
            </>
          )}
        </aside>
      </div>
    </Page>
  )
}

export default function LastDay() {
  const { t } = useTranslation()
  return <StudentOnly title={t('lastDay.title')}>{() => <StayPage title={t('lastDay.title')} failed={t('deposit.failed')} needsDeposit>{(stay) => <LastDayView key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
