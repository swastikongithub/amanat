import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AddProof } from '../components/AddProof.jsx'
import { DeleteRecord } from '../components/DeleteRecord.jsx'
import { ErrorSummary, Field } from '../components/Field.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { RoomPhotoList } from '../components/RoomPhotoList.jsx'
import { LoadingPage } from '../components/Loading.jsx'
import { StudentOnly } from '../components/StudentOnly.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { api } from '../lib/api.js'
import { chooseRecord } from '../lib/record.js'
import { addDays, todayInIndia } from '../lib/days.js'
import { inr, showDate } from '../lib/format.js'
import { DEFAULT_DAYS } from '../lib/moments.js'
import { ROOM_AREAS, filesDone, hasPaper, isAmount, photosDone, toPaise, useSaveStay, useStays } from '../lib/stays.js'
import { useUpload } from '../lib/upload.js'

const WAYS = ['upi', 'bank', 'cash']
const PROMISES = ['meals', 'wifi', 'laundry', 'power_backup', 'cleaning']
const rupees = (paise) => (paise ? String(paise / 100) : '')
const paise = (text) => (isAmount(text) ? toPaise(text) : null)
const isDays = (text) => text === '' || (/^\d{1,3}$/.test(text) && Number(text) <= 365)

const fromStay = (stay, pg) => ({
  building: stay?.pg?.id ?? pg ?? '', movedIn: stay?.movedIn ?? todayInIndia(), room: stay?.room ?? '',
  deposit: rupees(stay?.deposit), rent: rupees(stay?.rent), depositHow: stay?.depositHow ?? 'upi',
  refundDays: String(stay?.refundDays ?? ''), noticeDays: String(stay?.noticeDays ?? ''), promised: stay?.promised ?? [], noAgreement: stay?.noAgreement ?? false,
})

// What each step still needs. Steps 4 and 5 can always wait.
function findErrors(step, form, t) {
  const wrong = {
    1: {
      building: !form.building && 'noPg',
      movedIn: !form.movedIn ? 'noDate' : (form.movedIn < '2015-01-01' || form.movedIn > addDays(todayInIndia(), 180)) && 'badDate',
    },
    2: { deposit: !paise(form.deposit) && 'badDeposit', rent: !paise(form.rent) && 'badRent' },
    3: { refundDays: !isDays(form.refundDays) && 'badDays', noticeDays: !isDays(form.noticeDays) && 'badDays' },
  }[step] ?? {}
  return Object.fromEntries(Object.entries(wrong).filter(([, key]) => key).map(([id, key]) => [id, t(`start.${key}`)]))
}

const toBody = (step, form) => ({
  1: { building: form.building, movedIn: form.movedIn, room: form.room },
  2: { deposit: paise(form.deposit), rent: paise(form.rent), depositHow: form.depositHow },
  3: { refundDays: form.refundDays === '' ? null : Number(form.refundDays), noticeDays: form.noticeDays === '' ? null : Number(form.noticeDays), promised: form.promised, noAgreement: form.noAgreement },
}[step] ?? {})

function ProofRow({ stay, type, title, hint, done }) {
  const { t } = useTranslation()
  const upload = useUpload(stay.id)
  return (
    <li className="file">
      <div><h3>{title}</h3><p className="s">{hint}</p></div>
      <AddProof type={type} upload={upload} className="btn2" aria-pressed={done} label={`${t(done ? 'start.addMore' : 'start.addFile')}: ${title}`}>{t(done ? 'start.addMore' : 'start.addFile')}</AddProof>
      {(upload.progress || upload.error) && <div className="w-full"><UploadStatus upload={upload} label={title} /></div>}
    </li>
  )
}

// Changing a finished record needs only the first three steps: proof and photos have pages of their own.
const LAST = { new: 5, edit: 3 }

function Steps({ stay, before, editing }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState(() => fromStay(stay, params.get('pg')))
  const [attempt, setAttempt] = useState(0)
  const save = useSaveStay()
  const pgs = useQuery({ queryKey: ['pgs', 'sort=cost'], queryFn: () => api('/pgs?sort=cost') })

  // The step is in the address, so the Back button of the browser goes one step back.
  const last = editing ? LAST.edit : LAST.new
  const asked = Number(params.get('step')) || (!editing && stay?.step) || 1
  const step = stay ? Math.min(Math.max(asked, 1), last) : 1
  const names = t('start.names', { returnObjects: true }).slice(0, last)
  const errors = attempt ? findErrors(step, form, t) : {}
  const set = (part) => setForm((old) => ({ ...old, ...part }))
  const field = (id, label, more) => <Field id={id} label={label} error={errors[id]} value={form[id]} onChange={(e) => set({ [id]: e.target.value })} {...more} />
  const goTo = (n) => { setAttempt(0); save.reset(); setParams({ ...(editing && { edit: stay.id }), step: n }); window.scrollTo(0, 0) }

  const next = (e) => {
    e.preventDefault()
    setAttempt((n) => n + 1)
    if (Object.keys(findErrors(step, form, t)).length) return
    const finished = step === last
    save.mutate({ id: stay?.id, ...toBody(step, form), ...(stay && !editing && (finished ? { finished: Boolean(stay.deposit) } : { step: step + 1 })) }, {
      onSuccess: ({ id }) => { if (id) chooseRecord(id); if (finished) navigate('/me'); else goTo(step + 1) },
    })
  }
  // Saves what can be saved, and leaves.
  const later = () => {
    if (!stay && Object.keys(findErrors(1, form, t)).length) return navigate('/me')
    const good = Object.keys(findErrors(step, form, t)).length ? {} : toBody(step, form)
    save.mutate({ id: stay?.id, ...good, ...(stay && !editing && { step }) }, { onSuccess: ({ id }) => { if (id) chooseRecord(id); navigate('/me') } })
  }

  const list = pgs.data?.pgs ?? []
  const chosen = list.find((p) => p.id === form.building)
  const files = stay ? filesDone(stay) : 0
  const days = form.refundDays === '' || !isDays(form.refundDays) ? DEFAULT_DAYS : Number(form.refundDays)
  const soFar = [
    [t('start.pg'), chosen?.name ?? stay?.pg?.name ?? t('start.notSet')],
    [t('start.movedIn'), form.movedIn ? showDate(form.movedIn) : t('start.notSet')],
    [t('start.paid'), paise(form.deposit) ? inr(paise(form.deposit)) : t('start.notSet')],
    [t('pg.due'), t('start.afterLeaving', { count: days })],
    [t('start.names.3'), t('start.ofTwo', { count: files })],
    [t('start.names.4'), t('start.ofFive', { count: stay ? photosDone(stay) : 0 })],
  ]

  const title = editing ? t('start.editTitle', { name: stay.pg.name }) : t('start.title')
  return (
    <Page title={title}>
      <h1 className="wrap-anywhere">{title}</h1>
      {!stay && before && <p className="note mt-6">{t('start.another', { name: before.pg.name })}</p>}
      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="font-semibold" role="status">{t('start.where', { n: step, of: last, name: names[step - 1] })}</p>
        <button className="lnk" disabled={save.isPending} onClick={later}>{t(editing ? 'start.saveLeave' : 'start.later')}</button>
      </div>
      <div className="prog" role="progressbar" aria-label={t('start.done')} aria-valuemin={1} aria-valuemax={last} aria-valuenow={step}>
        {names.map((name, i) => <i key={name} className={i < step ? 'on' : undefined} />)}
      </div>
      <div className="two mt-10">
        <form noValidate onSubmit={next}>
          <h2>{t(`start.h${step}`)}</h2>
          {(attempt > 0 || save.isError) && (
            <div className="mt-5 grid gap-3">
              <ErrorSummary title={t('start.problem')} errors={errors} attempt={attempt} />
              {save.isError && <p role="alert" className="err">{t(save.error.code === 'you_run_it' ? 'start.youRunIt' : save.error.code === 'locked' ? 'start.locked' : 'start.failed')} {save.error.status === 0 && t('common.offlineText')}</p>}
            </div>
          )}
          {step === 1 && (
            <div className="mt-6 grid gap-5">
              <div>
                {field('building', t('start.pg'), { as: 'select', options: [['', t(pgs.isPending ? 'common.loading' : 'start.choosePg')], ...list.map((p) => [p.id, `${p.name}, ${p.area}`])] })}
                {pgs.isError && <p role="alert" className="bad mt-1">{t('find.failed')} <button type="button" className="lnk" onClick={() => pgs.refetch()}>{t('common.tryAgain')}</button></p>}
                <p className="s mt-1">{t('start.missing')} <Link className="lnk" to="/pgs/new">{t('start.tell')}</Link></p>
              </div>
              <div className="g2">
                {field('movedIn', t('start.movedIn'), { type: 'date', max: addDays(todayInIndia(), 180) })}
                {field('room', t('start.room'), { maxLength: 40, autoComplete: 'off' })}
              </div>
            </div>
          )}
          {step === 2 && (
            <div className="mt-6 grid gap-5">
              <div className="g2">
                {field('deposit', t('start.deposit'), { as: Money })}
                {field('rent', t('start.rent'), { as: Money })}
              </div>
              {field('depositHow', t('start.how'), { as: 'select', options: WAYS.map((w) => [w, t(`start.ways.${w}`)]) })}
              <p aria-live="polite">{t(`start.tips.${form.depositHow}`)}</p>
            </div>
          )}
          {step === 3 && (
            <>
              <p className="mt-3">{t('start.promiseText')}</p>
              <div className="g2 mt-6">
                {field('refundDays', t('start.refundDays'), { inputMode: 'numeric', hint: t('start.refundHint') })}
                {field('noticeDays', t('start.noticeDays'), { inputMode: 'numeric' })}
              </div>
              <fieldset className="mt-6">
                <legend className="fl">{t('start.included')}</legend>
                <div className="ticks">
                  {PROMISES.map((p) => (
                    <label key={p} className="tick">
                      <input className="ck" type="checkbox" checked={form.promised.includes(p)} onChange={(e) => set({ promised: e.target.checked ? [...form.promised, p] : form.promised.filter((x) => x !== p) })} />
                      <span>{t(`start.promises.${p}`)}</span>
                    </label>
                  ))}
                  <label className="tick"><input className="ck" type="checkbox" checked={form.noAgreement} onChange={(e) => set({ noAgreement: e.target.checked })} /><span>{t('start.noAgreement')}</span></label>
                </div>
              </fieldset>
            </>
          )}
          {step === 4 && (
            <>
              <p className="mt-3">{t('start.proofText')}</p>
              <ul className="mt-5">
                <ProofRow stay={stay} type="agreement" title={t('proof.types.agreement')} hint={t('start.agreementHint')} done={hasPaper(stay)} />
                <ProofRow stay={stay} type="deposit_receipt" title={t('start.receipt')} hint={t('start.receiptHint')} done={stay.files.some((f) => f.type === 'deposit_receipt')} />
              </ul>
            </>
          )}
          {step === 5 && <><p className="mt-3">{t('start.photoText')}</p><RoomPhotoList stay={stay} areas={ROOM_AREAS} /></>}
          <div className="mt-8 flex flex-wrap gap-3">
            <button className="btn" disabled={save.isPending}>{t(save.isPending ? 'common.saving' : editing && step === last ? 'start.saveAll' : step === 5 ? 'start.finish' : step === 4 && !files ? 'start.proofLater' : 'start.next')}</button>
            {step > 1 && <button type="button" className="btn2 tall" onClick={() => goTo(step - 1)}>{t('start.back')}</button>}
          </div>
        </form>
        <aside className="side">
          <h3>{t('start.soFar')}</h3>
          <dl className="kv mt-3">{soFar.map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd className="wrap-anywhere">{v}</dd></div>)}</dl>
          <p className="s mt-4">{t('start.private')}</p>
          {stay && <DeleteRecord stay={stay} />}
        </aside>
      </div>
    </Page>
  )
}

function Start() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { data, isPending, error, refetch } = useStays()
  if (isPending) return <LoadingPage title={t('start.title')} />
  if (!data) return <Page title={t('start.title')}><h1>{t('start.title')}</h1><Problem title={t('deposit.failed')} error={error} retry={refetch} /></Page>
  // Changing one comes first, then a half-done record. Choosing a PG on its page starts with that PG.
  const editing = data.stays.find((s) => s.id === params.get('edit'))
  const open = editing ?? data.stays.find((s) => !s.finished)
  return <Steps key={open?.id ?? params.get('pg') ?? 'new'} stay={open} before={data.stays[0]} editing={!!editing} />
}

export default function StartPage() {
  const { t } = useTranslation()
  return <StudentOnly title={t('start.title')}>{() => <Start />}</StudentOnly>
}
