import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { ErrorSummary, Field } from '../components/Field.jsx'
import { Icon } from '../components/Icon.jsx'
import { Money } from '../components/Money.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { toast } from '../components/Toast.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { todayInIndia } from '../lib/days.js'
import { inr, monthName, showMonth } from '../lib/format.js'
import { WAYS, asBefore, rentMonths, tellsHow } from '../lib/rent.js'
import { isAmount, toPaise, useSaveRent } from '../lib/stays.js'
import { useUpload } from '../lib/upload.js'

const rupees = (paise) => (paise ? String(paise / 100) : '')

function findErrors(form, t) {
  const wrong = {
    rent: !isAmount(form.rent) && 'badRent',
    electricity: form.electricity && !isAmount(form.electricity) && 'badPart',
    other: form.other && !isAmount(form.other) && 'badPart',
    method: !form.method && 'badMethod',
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
    rent: rupees(last?.rent ?? stay.rent), electricity: rupees(last?.electricity), other: rupees(last?.other), method: last?.method ?? stay.depositHow ?? '',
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
    onDone()
    toast(t(words, { month: name }), () => save.mutateAsync(asBefore(month, old, stay.files)))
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
    <section>
      <h2>{showMonth(month)}</h2>
      <p className="lead mt-2">{old ? t('rent.change') : last ? t('rent.same', { month: monthName(last.month) }) : t('rent.first')}</p>
      <form noValidate onSubmit={(e) => { e.preventDefault(); send(false) }}>
        <div className="mt-5 empty:hidden"><ErrorSummary title={t('rent.problem')} errors={errors} attempt={attempt} /></div>
        <div className="g3 mt-5">
          {field('rent', t('rent.rent'), money)}
          {field('electricity', t('rent.electricity'), money)}
          {field('other', t('rent.other'), money)}
        </div>
        <details className="faq mt-5" open={!tellsHow(last)}>
          <summary><span>{t('rent.details')}</span><Icon name="down" /></summary>
          <p>{t('rent.detailsText')}</p>
          <div className="g2 pb-5">
            {field('method', t('rent.method'), { as: 'select', options: [...(form.method ? [] : [['', t('rent.chooseMethod')]]), ...WAYS.map((w) => [w, t(`start.ways.${w}`)])] })}
            {field('paidOn', t('rent.paidOn'), { type: 'date', max: todayInIndia() })}
            {field('payee', t('rent.payee'), { hint: t('rent.payeeHint'), maxLength: 80, autoComplete: 'off' })}
            {field('transactionId', t('rent.transaction'), { hint: t('rent.transactionHint'), maxLength: 60, autoComplete: 'off' })}
          </div>
        </details>
        {form.method === 'cash' && <p className="notice mt-5">{t('rent.cashTip')}</p>}
        <p className="mt-6"><span className="s block">{t('rent.total')}</span><span className="sum" aria-live="polite">{inr(total)}</span></p>
        <UploadStatus upload={upload} label={t('rent.addShot')} />
        {warned && !file && (
          <div role="alert" className="notice mt-5">
            <p>{t('rent.warn')}</p>
            <Pane className="mt-3" onClick={() => send(true)}>{t('rent.anyway')}</Pane>
          </div>
        )}
        {save.isError && <p role="alert" className="err mt-5">{t(save.error.code === 'transaction_used' ? 'rent.used' : 'rent.failed')}</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button className="btn" busy={(save.isPending && !save.variables.remove) || upload.isPending}>{t('rent.save', { month: name })}</Button>
          <AddProof as={Button} className="btn2" type="rent_payment" upload={upload} onSaved={(f) => { setFile(f?.id); setWarned(false) }}>
            {t(file ? 'rent.shotAdded' : 'rent.addShot')}
          </AddProof>
        </div>
        {old && (
          <div className="mt-5 flex flex-wrap gap-2">
            <Pane onClick={onCancel}>{t('rent.cancel')}</Pane>
            <Pane busy={save.isPending && save.variables.remove} onClick={() => save.mutate({ month, remove: true }, { onSuccess: done('rent.deleted') })}>{t('rent.delete')}</Pane>
          </div>
        )}
      </form>
    </section>
  )
}

function Months({ stay }) {
  const { t } = useTranslation()
  const months = rentMonths(stay, todayInIndia())
  const paymentOf = (month) => stay.payments.find((p) => p.month === month)
  const [picked, setPicked] = useState(null)
  const [done, setDone] = useState(false)
  // This month opens by itself until it is saved.
  const open = picked ?? (!done && months[0] && !paymentOf(months[0]) ? months[0] : null)
  const show = (month) => { setPicked(month); setDone(false); window.scrollTo(0, 0) }
  const proofOf = (p) => (stay.files.some((f) => f.id === p.file) ? t(`rent.proofs.${p.method}`) : t('rent.noProof'))
  return (
    <Page title={t('rent.title')}>
      <div className="two split">
        <div>
          <h1>{t('rent.title')}</h1>
          {open && <div className="mt-8"><MonthForm key={open} stay={stay} month={open} onDone={() => { setDone(true); setPicked(null) }} onCancel={() => setPicked(null)} /></div>}
          <section className={open ? 'part' : 'mt-8'}>
            <h2>{t('rent.months')}</h2>
            <ul className="months">
              {months.map((month) => {
                const p = paymentOf(month)
                const name = showMonth(month)
                return (
                  <li key={month} className="file">
                    <div><h3>{name}</h3><p className="s">{p ? t('rent.line', { amount: inr(p.total), proof: proofOf(p) }) : t('rent.notSaved')}</p></div>
                    <Pane aria-label={t(p ? 'rent.editLabel' : 'rent.addLabel', { month: name })} onClick={() => show(month)}>{t(p ? 'rent.edit' : 'rent.add')}</Pane>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
        <Night label={t('rent.count', { count: stay.payments.length })}>
          <h2 className="text-part">{t('rent.count', { count: stay.payments.length })}</h2>
          <p className="lead mt-1">{t('rent.enough')}</p>
          <hr className="night-line" />
          <h2 className="text-part">{t('rent.helps')}</h2>
          <p className="lead mt-1">{t('rent.helpsText')}</p>
        </Night>
      </div>
    </Page>
  )
}

export default function Rent() {
  const { t } = useTranslation()
  return <StudentOnly title={t('rent.title')}>{() => <StayPage title={t('rent.title')} failed={t('deposit.failed')}>{(stay) => <Months key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
