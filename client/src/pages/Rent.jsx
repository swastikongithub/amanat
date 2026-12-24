import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { ErrorSummary, Field } from '../components/Field.jsx'
import { Icon } from '../components/Icon.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { toast } from '../components/Toast.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { monthsBetween, todayInIndia } from '../lib/days.js'
import { inr, monthName, showMonth } from '../lib/format.js'
import { isAmount, toPaise, useSaveRent } from '../lib/stays.js'
import { useUpload } from '../lib/upload.js'

const WAYS = ['upi', 'bank', 'cash']
const rupees = (paise) => (paise ? String(paise / 100) : '')

function findErrors(form, t) {
  const wrong = {
    rent: !isAmount(form.rent) && 'badRent',
    electricity: form.electricity && !isAmount(form.electricity) && 'badPart',
    other: form.other && !isAmount(form.other) && 'badPart',
    paidOn: form.paidOn > todayInIndia() && 'badDate',
    transactionId: form.transactionId && !/^[A-Z0-9]{6,40}$/i.test(form.transactionId.replace(/[\s-]/g, '')) && 'badTransaction',
  }
  return Object.fromEntries(Object.entries(wrong).filter(([, key]) => key).map(([id, key]) => [id, t(`rent.${key}`)]))
}

function MonthForm({ stay, month, onDone, onCancel }) {
  const { t } = useTranslation()
  const old = stay.payments.find((p) => p.month === month)
  const last = old ?? stay.payments.find((p) => p.month < month) ?? stay.payments[0]
  const [form, setForm] = useState({
    rent: rupees(last?.rent ?? stay.rent), electricity: rupees(last?.electricity), other: rupees(last?.other), method: last?.method ?? stay.depositHow ?? 'upi',
    payee: last?.payee ?? '', paidOn: old?.paidOn ?? '', transactionId: old?.transactionId ?? '',
  })
  const [file, setFile] = useState(stay.files.some((f) => f.id === old?.file) ? old.file : undefined)
  const [attempt, setAttempt] = useState(0)
  const [warned, setWarned] = useState(false)
  const save = useSaveRent(stay.id)
  const upload = useUpload(stay.id)
  const name = monthName(month)
  const errors = attempt ? findErrors(form, t) : {}
  const total = ['rent', 'electricity', 'other'].reduce((sum, k) => sum + (isAmount(form[k]) ? toPaise(form[k]) : 0), 0)
  const field = (id, label, more) => <Field id={id} label={label} error={errors[id]} value={form[id]} onChange={(e) => setForm({ ...form, [id]: e.target.value })} {...more} />
  const money = { as: Money }
  // Undo puts back what was there: the payment as it was, or nothing.
  const done = (words) => () => {
    const { month: _, total: __, ...before } = old ?? {}
    onDone()
    toast(t(words, { month: name }), () => save.mutateAsync(old ? { month, ...before } : { month, remove: true }))
  }

  const send = (anyway) => {
    setAttempt((n) => n + 1)
    if (Object.keys(findErrors(form, t)).length) return
    if (!file && !anyway) { setWarned(true); return }
    save.mutate({
      month, rent: toPaise(form.rent), electricity: toPaise(form.electricity || 0), other: toPaise(form.other || 0), method: form.method, file,
      payee: form.payee.trim() || undefined, paidOn: form.paidOn || undefined, transactionId: form.transactionId.trim() || undefined,
    }, { onSuccess: done('rent.saved') })
  }
  return (
    <section className="panel bg-wash">
      <h2>{showMonth(month)}</h2>
      <p className="mt-2">{old ? t('rent.change') : last ? t('rent.same', { month: monthName(last.month) }) : t('rent.first')}</p>
      <form noValidate onSubmit={(e) => { e.preventDefault(); send(false) }}>
        <div className="mt-5 empty:hidden"><ErrorSummary title={t('rent.problem')} errors={errors} attempt={attempt} /></div>
        <div className="g3 mt-5">
          {field('rent', t('rent.rent'), money)}
          {field('electricity', t('rent.electricity'), money)}
          {field('other', t('rent.other'), money)}
        </div>
        <details className="faq mt-5">
          <summary><span>{t('rent.details')}</span><Icon name="down" /></summary>
          <p>{t('rent.detailsText')}</p>
          <div className="g2 pb-5">
            {field('method', t('rent.method'), { as: 'select', options: WAYS.map((w) => [w, t(`start.ways.${w}`)]) })}
            {field('paidOn', t('rent.paidOn'), { type: 'date', max: todayInIndia() })}
            {field('payee', t('rent.payee'), { hint: t('rent.payeeHint'), maxLength: 80, autoComplete: 'off' })}
            {field('transactionId', t('rent.transaction'), { hint: t('rent.transactionHint'), maxLength: 60, autoComplete: 'off' })}
          </div>
        </details>
        {form.method === 'cash' && <p className="s mt-4 text-ink">{t('rent.cashTip')}</p>}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p><span className="s block">{t('rent.total')}</span><span className="sum" aria-live="polite">{inr(total)}</span></p>
          <div className="flex flex-wrap gap-3">
            <AddProof type="rent_payment" upload={upload} onSaved={(f) => { setFile(f?.id); setWarned(false) }} className="btn2" aria-pressed={!!file}>{t(file ? 'rent.shotAdded' : 'rent.addShot')}</AddProof>
            <Button className="btn" busy={(save.isPending && !save.variables.remove) || upload.isPending}>{t('rent.save', { month: name })}</Button>
          </div>
        </div>
        <UploadStatus upload={upload} label={t('rent.addShot')} />
        {warned && !file && <p role="alert" className="bad mt-4">{t('rent.warn')} <button type="button" className="lnk" onClick={() => send(true)}>{t('rent.anyway')}</button></p>}
        {save.isError && <p role="alert" className="err mt-4">{t(save.error.code === 'transaction_used' ? 'rent.used' : 'rent.failed')}</p>}
        {old && (
          <div className="mt-2 flex flex-wrap gap-x-6">
            <Button type="button" className="lnk" busy={save.isPending && save.variables.remove} onClick={() => save.mutate({ month, remove: true }, { onSuccess: done('rent.deleted') })}>{t('rent.delete')}</Button>
            <button type="button" className="lnk" onClick={onCancel}>{t('rent.cancel')}</button>
          </div>
        )}
      </form>
    </section>
  )
}

function Months({ stay }) {
  const { t } = useTranslation()
  const months = monthsBetween(stay.movedIn, todayInIndia())
  const paymentOf = (month) => stay.payments.find((p) => p.month === month)
  const [picked, setPicked] = useState(null)
  const [done, setDone] = useState(false)
  // This month opens by itself until it is saved.
  const open = picked ?? (!done && months[0] && !paymentOf(months[0]) ? months[0] : null)
  const show = (month) => { setPicked(month); setDone(false); window.scrollTo(0, 0) }
  const proofOf = (p) => (stay.files.some((f) => f.id === p.file) ? t(`rent.proofs.${p.method}`) : t('rent.noProof'))
  return (
    <Page title={t('rent.title')}>
      <h1>{t('rent.title')}</h1>
      <div className="two mt-8">
        <div>
          {open && <MonthForm key={open} stay={stay} month={open} onDone={() => { setDone(true); setPicked(null) }} onCancel={() => setPicked(null)} />}
          <section className={open ? 'mt-10' : undefined}>
            <h2>{t('rent.months')}</h2>
            <table className="t mt-4">
              <thead><tr><th scope="col" className="w-34/100">{t('rent.month')}</th><th scope="col" className="w-22/100">{t('rent.paid')}</th><th scope="col">{t('rent.proof')}</th></tr></thead>
              <tbody>
                {months.map((month) => {
                  const p = paymentOf(month)
                  const name = showMonth(month)
                  return (
                    <tr key={month}>
                      <th scope="row">{name}</th>
                      <td>{p ? inr(p.total) : <span className="text-soft">{t('rent.notSaved')}</span>}</td>
                      <td>
                        <span className="flex flex-wrap items-center justify-between gap-x-4">
                          {p ? proofOf(p) : ''}
                          <button className="lnk -my-2.25 ml-auto" aria-label={t(p ? 'rent.editLabel' : 'rent.addLabel', { month: name })} onClick={() => show(month)}>{t(p ? 'rent.edit' : 'rent.add')}</button>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        </div>
        <aside className="side"><h3>{t('rent.count', { count: stay.payments.length })}</h3><p className="mt-1">{t('rent.enough')}</p><h3 className="mt-6">{t('rent.helps')}</h3><p className="mt-1">{t('rent.helpsText')}</p></aside>
      </div>
    </Page>
  )
}

export default function Rent() {
  const { t } = useTranslation()
  return <StudentOnly title={t('rent.title')}>{() => <StayPage title={t('rent.title')} failed={t('deposit.failed')}>{(stay) => <Months key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
