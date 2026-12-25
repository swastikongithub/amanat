import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { todayInIndia } from '../lib/days.js'
import { monthName } from '../lib/format.js'
import { isAmount, toPaise, useSaveRent } from '../lib/stays.js'
import { useUpload } from '../lib/upload.js'
import { AddProof } from './AddProof.jsx'
import { Button } from './Button.jsx'
import { Choices, Field } from './Field.jsx'
import { Money } from './Money.jsx'
import { Pane } from './Pane.jsx'
import { Row } from './Row.jsx'
import { Sheet } from './Sheet.jsx'
import { toast } from './Toast.jsx'
import { UploadStatus } from './UploadStatus.jsx'

// The quick way to save this month: one amount, one day, one screenshot, one button.
export function SaveRent({ stay, month, open, onClose }) {
  const { t } = useTranslation()
  const today = todayInIndia()
  const last = stay.payments.find((p) => p.month !== month)
  const before = last?.total ?? stay.rent
  const [amount, setAmount] = useState(before ? String(before / 100) : '')
  const [day, setDay] = useState('today')
  const [paidOn, setPaidOn] = useState('')
  const [file, setFile] = useState(null)
  const [asked, setAsked] = useState(false)
  const save = useSaveRent(stay.id)
  const upload = useUpload(stay.id)
  const name = monthName(month)
  const wrong = asked && !isAmount(amount)
  // Only this month can have been paid today. For an earlier month nobody is asked for the day.
  const thisMonth = month === today.slice(0, 7)
  const paid = !thisMonth ? undefined : day === 'today' ? today : paidOn
  const badDay = thisMonth && (!paid || paid > today)

  const done = () => {
    onClose()
    setFile(null)
    toast(t('rent.saved', { month: name }), () => save.mutateAsync({ month, remove: true }))
  }
  const send = () => {
    setAsked(true)
    if (!isAmount(amount) || badDay) return
    const total = toPaise(amount)
    // The same amount keeps the same split. A new amount is saved as one sum: we do not guess the parts.
    const parts = last && total === last.total ? { rent: last.rent, electricity: last.electricity, other: last.other } : { rent: total }
    save.mutate({ month, ...parts, method: last?.method ?? stay.depositHow ?? 'upi', payee: last?.payee, paidOn: paid, file: file?.id }, { onSuccess: done })
  }
  return (
    <Sheet title={t('rent.sheetFirst', { month: name })} open={open} onClose={onClose}>
      <div className="mt-5">
        <Money
          size="huge" aria-label={t('rent.amount', { month: name })} aria-invalid={wrong || undefined} aria-describedby={wrong ? 'rent-wrong' : 'rent-about'}
          value={amount} onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      {wrong ? <p id="rent-wrong" role="alert" className="bad mt-2">{t('rent.badAmount')}</p>
        : <p id="rent-about" className="mt-2 text-soft">{last ? t('rent.sheetSame', { month: monthName(last.month) }) : t('rent.sheetText')}</p>}
      {thisMonth && <Choices className="mt-6" quiet label={t('rent.when')} options={[['today', t('rent.today')], ['other', t('rent.otherDay')]]} value={day} onChange={setDay} />}
      {thisMonth && day === 'other' && (
        <Field className="mt-4" type="date" max={today} label={t('rent.paidOn')} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} error={asked && badDay ? t('rent.badDate') : undefined} />
      )}
      <ul className="mt-3">
        <AddProof as={Row} type="rent_payment" upload={upload} onSaved={setFile} title={t(file ? 'rent.shotAdded' : 'rent.sheetShot')} text={t(file ? 'rent.shotAgain' : 'rent.shotHint')} />
      </ul>
      <UploadStatus upload={upload} label={t('rent.sheetShot')} />
      <Pane className="mt-4" quiet arrow="next" to="/me/rent">{t('rent.split')}</Pane>
      <div className="sheet-end">
        {save.isError && <p role="alert" className="err">{t('rent.failed')}</p>}
        <Button busy={save.isPending || upload.isPending} onClick={send}>{t('rent.save', { month: name })}</Button>
      </div>
    </Sheet>
  )
}
