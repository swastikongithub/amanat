import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { todayInIndia } from '../lib/days.js'
import { monthName } from '../lib/format.js'
import { WAYS, asBefore, tellsHow } from '../lib/rent.js'
import { isAmount, toPaise, useSaveRent } from '../lib/stays.js'
import { useUpload } from '../lib/upload.js'
import { AddProof } from './AddProof.jsx'
import { Button } from './Button.jsx'
import { Choices, Field } from './Field.jsx'
import { Money } from './Money.jsx'
import { Pane } from './Pane.jsx'
import { Row } from './Row.jsx'
import { Sheet, useStill } from './Sheet.jsx'
import { toast } from './Toast.jsx'
import { UploadStatus } from './UploadStatus.jsx'

// The quick way to save this month: one amount, one day, one screenshot, one button.
export function SaveRent({ stay, month, open, onClose }) {
  const { t } = useTranslation()
  const today = todayInIndia()
  const save = useSaveRent(stay.id)
  const still = !open || save.isPending
  // This month, if it is saved already and only its screenshot is missing. Otherwise the newest other one is copied.
  const old = useStill(stay.payments.find((p) => p.month === month), still)
  const from = old ?? stay.payments.find((p) => p.month !== month)
  const before = from?.total ?? stay.rent
  const [amount, setAmount] = useState(before ? String(before / 100) : '')
  const [day, setDay] = useState(!old || old.paidOn === today ? 'today' : old.paidOn && 'other')
  const [paidOn, setPaidOn] = useState(old?.paidOn ?? '')
  const [how, setHow] = useState({ method: from?.method ?? stay.depositHow ?? '', payee: from?.payee ?? '' })
  const asks = !tellsHow(from)
  const [file, setFile] = useState(null)
  const added = useStill(!!file, still)
  const [asked, setAsked] = useState(false)
  const upload = useUpload(stay.id, !open)
  const name = monthName(month)
  const wrong = asked && !isAmount(amount)
  // Only this month can have been paid today. For an earlier month nobody is asked for the day.
  const thisMonth = month === today.slice(0, 7)
  const paid = !thisMonth ? old?.paidOn : day === 'today' ? today : day === 'other' ? paidOn : undefined
  const badDay = thisMonth && day === 'other' && (!paid || paid > today)

  const done = () => {
    onClose()
    setFile(null)
    toast(t('rent.saved', { month: name }), () => save.mutateAsync(asBefore(month, old, stay.files)))
  }
  const send = () => {
    setAsked(true)
    if (!isAmount(amount) || badDay || !how.method) return
    const total = toPaise(amount)
    // The same amount keeps the same split. A new amount is saved as one sum: we do not guess the parts.
    const parts = from && total === from.total ? { rent: from.rent, electricity: from.electricity, other: from.other } : { rent: total }
    const payee = asks && how.method === 'cash' ? undefined : how.payee.trim() || undefined
    save.mutate({ month, ...parts, method: how.method, payee, paidOn: paid, transactionId: old?.transactionId, file: file?.id }, { onSuccess: done })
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
        : <p id="rent-about" className="mt-2 text-soft">{old ? t('rent.change') : from ? t('rent.sheetSame', { month: monthName(from.month) }) : t('rent.sheetText')}</p>}
      {thisMonth && <Choices className="mt-6" quiet label={t('rent.when')} options={[['today', t('rent.today')], ['other', t('rent.otherDay')]]} value={day} onChange={setDay} />}
      {thisMonth && day === 'other' && (
        <Field className="mt-4" type="date" max={today} label={t('rent.paidOn')} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} error={asked && badDay ? t('rent.badDate') : undefined} />
      )}
      {asks && (
        <div className="mt-6 grid gap-5">
          <Field
            as="select" label={t('rent.method')} value={how.method} onChange={(e) => setHow({ ...how, method: e.target.value })} error={asked && !how.method ? t('rent.badMethod') : undefined}
            options={[...(how.method ? [] : [['', t('rent.chooseMethod')]]), ...WAYS.map((w) => [w, t(`start.ways.${w}`)])]}
          />
          {how.method !== 'cash' && (
            <Field label={t('rent.payee')} hint={t('rent.payeeHint')} maxLength={80} autoComplete="off" value={how.payee} onChange={(e) => setHow({ ...how, payee: e.target.value })} />
          )}
        </div>
      )}
      <ul className="mt-3">
        <AddProof as={Row} type="rent_payment" upload={upload} onSaved={setFile} title={t(added ? 'rent.shotAdded' : 'rent.sheetShot')} text={t(added ? 'rent.shotAgain' : 'rent.shotHint')} />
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
