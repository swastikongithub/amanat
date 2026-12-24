import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { monthName } from '../lib/format.js'
import { isAmount, toPaise, useSaveRent } from '../lib/stays.js'
import { useUpload } from '../lib/upload.js'
import { AddProof } from './AddProof.jsx'
import { Button } from './Button.jsx'
import { Money } from './Money.jsx'
import { Sheet } from './Sheet.jsx'
import { toast } from './Toast.jsx'
import { UploadStatus } from './UploadStatus.jsx'

// The quick way to save this month: one amount, one screenshot, one button.
export function SaveRent({ stay, month, open, onClose }) {
  const { t } = useTranslation()
  const last = stay.payments.find((p) => p.month !== month)
  const before = last?.total ?? stay.rent
  const [amount, setAmount] = useState(before ? String(before / 100) : '')
  const [file, setFile] = useState(null)
  const [asked, setAsked] = useState(false)
  const save = useSaveRent(stay.id)
  const upload = useUpload(stay.id)
  const name = monthName(month)
  const wrong = asked && !isAmount(amount)

  const done = () => {
    onClose()
    setFile(null)
    toast(t('rent.saved', { month: name }), () => save.mutateAsync({ month, remove: true }))
  }
  const send = () => {
    setAsked(true)
    if (!isAmount(amount)) return
    const total = toPaise(amount)
    // The same amount keeps the same split. A new amount is saved as one sum: we do not guess the parts.
    const parts = last && total === last.total ? { rent: last.rent, electricity: last.electricity, other: last.other } : { rent: total }
    save.mutate({ month, ...parts, method: last?.method ?? stay.depositHow ?? 'upi', payee: last?.payee, file: file?.id }, { onSuccess: done })
  }
  return (
    <Sheet title={last ? t('rent.sheetSame', { month: monthName(last.month) }) : t('rent.sheetFirst', { month: name })} open={open} onClose={onClose}>
      <div className="mt-4"><Money size="huge" aria-label={t('rent.amount', { month: name })} aria-invalid={wrong || undefined} aria-describedby={wrong ? 'rent-wrong' : undefined} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
      {wrong && <p id="rent-wrong" role="alert" className="bad mt-2">{t('rent.badAmount')}</p>}
      <p className="mt-2 text-soft">{t('rent.sheetText')}</p>
      <div className="mt-6 grid gap-2">
        <AddProof type="rent_payment" upload={upload} onSaved={setFile} className="btn2" aria-pressed={!!file}>{t(file ? 'rent.shotAdded' : 'rent.sheetShot')}</AddProof>
        <UploadStatus upload={upload} label={t('rent.sheetShot')} />
        <Link className="lnk" to="/me/rent">{t('rent.split')}</Link>
      </div>
      <div className="sheet-end">
        {save.isError && <p role="alert" className="err">{t('rent.failed')}</p>}
        <Button busy={save.isPending || upload.isPending} onClick={send}>{t('rent.yes')}</Button>
      </div>
    </Sheet>
  )
}
