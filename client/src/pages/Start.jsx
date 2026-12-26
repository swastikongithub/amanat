import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { Days } from '../components/Days.jsx'
import { DeleteRecord } from '../components/DeleteRecord.jsx'
import { Choices, ErrorSummary, Field } from '../components/Field.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Problem } from '../components/Problem.jsx'
import { PgField } from '../components/PgField.jsx'
import { Progress } from '../components/Progress.jsx'
import { RoomPhotoList } from '../components/RoomPhotoList.jsx'
import { Search } from '../components/Search.jsx'
import { useLoading } from '../components/Loading.jsx'
import { LoadingColumn, StudentOnly } from '../components/StudentOnly.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { api } from '../lib/api.js'
import { chooseRecord } from '../lib/record.js'
import { addDays, todayInIndia } from '../lib/days.js'
import { inr, showDate } from '../lib/format.js'
import { DEFAULT_DAYS } from '../lib/moments.js'
import { NO_AGREEMENT, PROMISES, choose, chosenOf } from '../lib/promises.js'
import { ROOM_AREAS, filesDone, hasPaper, isAmount, photosDone, toPaise, useSaveStay, useStays } from '../lib/stays.js'
import { useUpload } from '../lib/upload.js'

const WAYS = ['upi', 'bank', 'cash']
// Why the server can refuse a record. Everything else is our fault.
const REFUSED = { you_run_it: 'start.youRunIt', locked: 'start.locked' }
const rupees = (paise) => (paise ? String(paise / 100) : '')
const paise = (text) => (isAmount(text) ? toPaise(text) : null)
const isDays = (text) => text === '' || (/^\d{1,3}$/.test(text) && Number(text) <= 365)

const fromStay = (stay, pg) => ({
  building: stay?.pg?.id ?? pg ?? '', movedIn: stay?.movedIn ?? todayInIndia(), room: stay?.room ?? '',
  deposit: rupees(stay?.deposit), rent: rupees(stay?.rent), depositHow: stay?.depositHow ?? 'upi',
  refundDays: String(stay?.refundDays ?? ''), noticeDays: String(stay?.noticeDays ?? ''), promised: stay?.promised ?? [], noAgreement: stay?.noAgreement ?? false,
})

// What each step still needs. Steps 4 and 5 can always wait.
function findErrors(step, form, t, stay) {
  // Nobody gives notice or leaves before they moved in. The server refuses that too, but only for a new date.
  const [end] = [stay?.case.noticeOn, stay?.case.movedOutOn].filter(Boolean).sort()
  const late = form.movedIn !== stay?.movedIn && form.movedIn > end
  const wrong = {
    1: {
      building: !form.building && 'noPg',
      movedIn: !form.movedIn ? 'noDate' : form.movedIn < '2015-01-01' || form.movedIn > addDays(todayInIndia(), 180) ? 'badDate' : late && 'afterEnd',
    },
    2: { deposit: !paise(form.deposit) && 'badDeposit', rent: !paise(form.rent) && 'badRent' },
    3: { refundDays: !isDays(form.refundDays) && 'badDays', noticeDays: !isDays(form.noticeDays) && 'badDays' },
  }[step] ?? {}
  return Object.fromEntries(Object.entries(wrong).filter(([, key]) => key).map(([id, key]) => [id, t(`start.${key}`, { date: end && showDate(end) })]))
}

const toBody = (step, form) => ({
  1: { building: form.building, movedIn: form.movedIn, room: form.room },
  2: { deposit: paise(form.deposit), rent: paise(form.rent), depositHow: form.depositHow },
  3: { refundDays: form.refundDays === '' ? null : Number(form.refundDays), noticeDays: form.noticeDays === '' ? null : Number(form.noticeDays), promised: form.promised, noAgreement: form.noAgreement },
}[step] ?? {})

function ProofRow({ stay, type, title, hint, done }) {
  const { t } = useTranslation()
  const upload = useUpload(stay.id)
  const button = t(done ? 'start.addMore' : 'start.addFile')
  return (
    <li className="file">
      <div><h2>{title}</h2><p className="s">{hint}</p></div>
      <div className="flex items-center gap-4">
        {done && <span className="s">{t('start.saved')}</span>}
        <AddProof type={type} upload={upload} label={`${button}: ${title}`}>{button}</AddProof>
      </div>
      {(upload.progress || upload.error) && <div className="w-full"><UploadStatus upload={upload} label={title} /></div>}
    </li>
  )
}

// What is known so far. A line that has no answer yet is left out.
function SoFar({ stay, form, pg }) {
  const { t } = useTranslation()
  const days = form.refundDays === '' || !isDays(form.refundDays) ? DEFAULT_DAYS : Number(form.refundDays)
  const lines = [
    [t('start.pg'), pg],
    [t('start.movedIn'), form.movedIn && showDate(form.movedIn)],
    [t('start.paid'), paise(form.deposit) && inr(paise(form.deposit))],
    [t('pg.due'), t('start.afterLeaving', { count: days })],
    [t('start.names.3'), t('start.ofTwo', { count: filesDone(stay) })],
    [t('start.names.4'), t('start.ofFive', { count: photosDone(stay) })],
  ].filter(([, value]) => value)
  return (
    <section className="part">
      <h2 className="text-part">{t('start.soFar')}</h2>
      <dl className="facts-of">{lines.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <div className="mt-5"><DeleteRecord stay={stay} /></div>
    </section>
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
  const [asksPg, setAsksPg] = useState(false)
  const [picked, setPicked] = useState(null)
  const save = useSaveStay()
  const pgs = useQuery({ queryKey: ['pgs', 'sort=cost'], queryFn: () => api('/pgs?sort=cost') })

  // The step is in the address, so the Back button of the browser goes one step back.
  const last = editing ? LAST.edit : LAST.new
  const asked = Number(params.get('step')) || (!editing && stay?.step) || 1
  const step = stay ? Math.min(Math.max(asked, 1), last) : 1
  const names = t('start.names', { returnObjects: true })
  const errors = attempt ? findErrors(step, form, t, stay) : {}
  const set = (part) => setForm((old) => ({ ...old, ...part }))
  const field = (id, label, more) => <Field id={id} label={label} error={errors[id]} value={form[id]} onChange={(e) => set({ [id]: e.target.value })} {...more} />
  const goTo = (n) => { setAttempt(0); save.reset(); setParams({ ...(editing && { edit: stay.id }), step: n }); window.scrollTo(0, 0) }

  const next = (e) => {
    e.preventDefault()
    setAttempt((n) => n + 1)
    if (Object.keys(findErrors(step, form, t, stay)).length) return
    const finished = step === last
    save.mutate({ id: stay?.id, ...toBody(step, form), ...(stay && !editing && (finished ? { finished: Boolean(stay.deposit) } : { step: step + 1 })) }, {
      onSuccess: ({ id }) => { if (id) chooseRecord(id); if (finished) navigate('/me'); else goTo(step + 1) },
    })
  }
  // Saves every field that is right, and leaves. A change, or a new record with a PG, would lose something then: it stays and says what is wrong.
  const later = () => {
    if (!stay && !form.building) return navigate('/me')
    const wrong = findErrors(step, form, t, stay)
    if ((editing || !stay) && Object.keys(wrong).length) return setAttempt((n) => n + 1)
    const good = Object.fromEntries(Object.entries(toBody(step, form)).filter(([id]) => !wrong[id]))
    save.mutate({ id: stay?.id, ...good, ...(stay && !editing && { step }) }, { onSuccess: ({ id }) => { if (id) chooseRecord(id); navigate('/me') } })
  }

  const list = pgs.data?.pgs ?? []
  // The one that was just picked and the one of the record are known without the list.
  const chosen = [picked, stay?.pg, ...list].find((p) => p?.id === form.building)
  const pg = chosen?.name
  const files = stay ? filesDone(stay) : 0
  const promises = [...PROMISES.map((p) => [p, t(`start.promises.${p}`)]), [NO_AGREEMENT, t('start.noAgreement')]]
  const leads = {
    1: !stay && before && t('start.another', { name: before.pg.name }), 2: t('start.h2Text'), 3: t('start.promiseText'), 4: t('start.proofText'), 5: t('start.photoText'),
  }
  const nextWords = editing && step === last ? t('start.saveAll')
    : step === 5 ? t('start.finish')
      : step === 4 && !files ? t('start.proofLater') : t('start.next', { returnObjects: true })[step - 1]
  const where = editing ? t('start.whereEdit', { n: step, of: last, name: stay.pg.name }) : t('start.where', { n: step, of: last, name: names[step - 1] })
  const leave = (className) => <Pane className={className} busy={save.isPending} onClick={later}>{t(editing ? 'start.saveLeave' : 'start.later')}</Pane>
  return (
    <Page title={editing ? t('start.editTitle', { name: stay.pg.name }) : t('start.title')} className="begin">
      <div className="w col page">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <Progress step={step} of={last}>
            <span className="wide-only wrap-anywhere">{where}</span>
            <span className="begin-small s whitespace-nowrap">{t('start.whereShort', { n: step, of: last })}</span>
          </Progress>
          {leave('begin-small shrink-0')}
        </div>
        <h1 className="mt-6">{t(`start.h${step}`)}</h1>
        {leads[step] && <p className="lead mt-2">{leads[step]}</p>}
        <form id="step" noValidate onSubmit={next}>
          {(attempt > 0 || save.isError) && (
            <div className="mt-6 grid gap-3 empty:hidden">
              <ErrorSummary title={t('start.problem')} errors={errors} attempt={attempt} />
              {save.isError && <p role="alert" className="err">{t(REFUSED[save.error.code] ?? 'start.failed')} {save.error.status === 0 && t('common.offlineSend')}</p>}
            </div>
          )}
          {step === 1 && (
            <div className="asks">
              <div>
                <PgField id="building" label={t('start.pg')} value={form.building} pg={chosen} error={errors.building} onOpen={() => setAsksPg(true)} />
                {pgs.isError && form.building && !chosen && <p role="alert" className="bad mt-2">{t('find.failed')} <Pane quiet onClick={() => pgs.refetch()}>{t('common.tryAgain')}</Pane></p>}
                <p className="s mt-2">{t('start.missing')} <Pane quiet arrow="next" to="/pgs/new">{t('start.tell')}</Pane></p>
              </div>
              {field('movedIn', t('start.movedIn'), { as: Days, max: addDays(todayInIndia(), 180) })}
              {field('room', t('start.room'), { maxLength: 40, autoComplete: 'off' })}
            </div>
          )}
          {step === 2 && (
            <div className="asks">
              {field('deposit', t('start.deposit'), { as: Money, size: 'question' })}
              <div>
                <Choices label={t('start.how')} options={WAYS.map((w) => [w, t(`start.ways.${w}`)])} value={form.depositHow} onChange={(depositHow) => set({ depositHow })} />
                <p aria-live="polite" className={form.depositHow === 'cash' ? 'notice mt-4' : 's mt-2'}>{t(`start.tips.${form.depositHow}`)}</p>
              </div>
              {field('rent', t('start.rent'), { as: Money })}
            </div>
          )}
          {step === 3 && (
            <div className="asks">
              <div className="g2">
                {field('refundDays', t('start.refundDays'), { inputMode: 'numeric', hint: t('start.refundHint') })}
                {field('noticeDays', t('start.noticeDays'), { inputMode: 'numeric' })}
              </div>
              <Choices several label={t('start.included')} options={promises} value={chosenOf(form)} onChange={(now) => set(choose(chosenOf(form), now))} />
            </div>
          )}
          {step === 4 && (
            <ul className="mt-6">
              <ProofRow stay={stay} type="agreement" title={t('proof.types.agreement')} hint={t('start.agreementHint')} done={hasPaper(stay)} />
              <ProofRow stay={stay} type="deposit_receipt" title={t('start.receipt')} hint={t('start.receiptHint')} done={stay.files.some((f) => f.type === 'deposit_receipt')} />
            </ul>
          )}
          {step === 5 && <RoomPhotoList stay={stay} areas={ROOM_AREAS} heading="h2" />}
        </form>
        <Search open={asksPg} onClose={() => setAsksPg(false)} onPick={(p) => { setPicked(p); set({ building: p.id }) }} />
        {stay && <SoFar stay={stay} form={form} pg={pg} />}
      </div>
      <div className="begin-bar">
        <div className="w col">
          {step > 1 && <Pane onClick={() => goTo(step - 1)}>{t('start.back')}</Pane>}
          <p className="s">{t(stay ? 'start.savedSoFar' : 'start.private')}</p>
          {leave('wide-only')}
          <Button form="step" busy={save.isPending}>{nextWords}</Button>
        </div>
      </div>
    </Page>
  )
}

function Start() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { data, isPending, error, refetch } = useStays()
  if (useLoading(isPending)) return <LoadingColumn unseen title={t('start.title')} />
  if (!data) return <Page title={t('start.title')}><h1>{t('start.title')}</h1><Problem title={t('deposit.failed')} error={error} retry={refetch} /></Page>
  // Changing one comes first, then a half-done record. Choosing a PG on its page starts with that PG.
  const editing = data.stays.find((s) => s.id === params.get('edit'))
  const open = editing ?? data.stays.find((s) => !s.finished)
  return <Steps key={open?.id ?? params.get('pg') ?? 'new'} stay={open} before={data.stays[0]} editing={!!editing} />
}

export default function StartPage() {
  const { t } = useTranslation()
  return <StudentOnly title={t('start.title')} loading={<LoadingColumn unseen title={t('start.title')} />}>{() => <Start />}</StudentOnly>
}
