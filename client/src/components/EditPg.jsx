import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { todayInIndia } from '../lib/days.js'
import { AREAS } from '../lib/find.js'
import { isAmount, toPaise } from '../lib/stays.js'
import { Button } from './Button.jsx'
import { ErrorSummary, Field } from './Field.jsx'
import { Money } from './Money.jsx'
import { Pane } from './Pane.jsx'
import { Sheet } from './Sheet.jsx'

const FACTS = ['meals', 'gateCloses', 'rooms', 'wifi', 'powerBackup', 'visitors']
const TEXTS = ['name', 'operator', 'address', 'googlePlaceId', 'rentDate', ...FACTS]
const rupees = (paise) => (paise ? String(paise / 100) : '')

const fromPg = (pg) => ({
  ...Object.fromEntries(TEXTS.map((k) => [k, pg[k] ?? ''])),
  area: pg.area, type: pg.type ?? '', rent: rupees(pg.rent), deposit: rupees(pg.deposit),
  walkMinutes: pg.walkMinutes ?? '', phone: pg.phone?.slice(3) ?? '', from: '', checkedOn: todayInIndia(),
})

// The server checks all of this again. These words only help the person who types.
function findErrors(form, t) {
  const wrong = {
    name: !form.name.trim() && 'noName',
    rent: form.rent && !isAmount(form.rent) ? 'badRent' : !form.rent && form.rentDate && 'rentNeedsDate',
    rentDate: form.rent && !form.rentDate && 'rentNeedsDate',
    deposit: form.deposit && !isAmount(form.deposit) && 'badDeposit',
    walkMinutes: form.walkMinutes !== '' && !/^\d{1,3}$/.test(form.walkMinutes) && 'badWalk',
    phone: form.phone && !/^[1-9]\d{9}$/.test(form.phone) && 'badPhone',
    googlePlaceId: form.googlePlaceId && !/^[\w-]{16,300}$/.test(form.googlePlaceId) && 'badPlace',
    from: (!form.from.trim() || /google|goo\.gl|g\.page/i.test(form.from)) && 'badSource',
    checkedOn: (!form.checkedOn || form.checkedOn > todayInIndia()) && 'badChecked',
  }
  return Object.fromEntries(Object.entries(wrong).filter(([, key]) => key).map(([id, key]) => [id, t(`edit.${key}`)]))
}

function toDetails(form) {
  const texts = Object.fromEntries(TEXTS.map((k) => [k, form[k].trim()]).filter(([, v]) => v))
  return {
    ...texts, area: form.area,
    ...(form.type && { type: form.type }),
    ...(form.rent && { rent: toPaise(form.rent) }),
    ...(form.deposit && { deposit: toPaise(form.deposit) }),
    ...(form.walkMinutes !== '' && { walkMinutes: Number(form.walkMinutes) }),
    ...(form.phone && { phone: `+91${form.phone}` }),
  }
}

export function EditPg({ pg, open, onClose }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [form, setForm] = useState(() => fromPg(pg))
  const [attempt, setAttempt] = useState(0)
  const save = useMutation({
    mutationFn: () => api(`/staff/pgs/${pg.id}`, { method: 'PUT', body: { details: toDetails(form), from: form.from.trim(), checkedOn: form.checkedOn } }),
    onSuccess: () => { client.invalidateQueries(); onClose() },
  })
  const errors = attempt ? findErrors(form, t) : {}
  const field = (id, label, more) => (
    <Field id={id} label={label} error={errors[id]} value={form[id]} onChange={(e) => setForm({ ...form, [id]: e.target.value })} {...more} />
  )
  const submit = (e) => {
    e.preventDefault()
    setAttempt((n) => n + 1)
    if (!Object.keys(findErrors(form, t)).length) save.mutate()
  }
  const numbers = { inputMode: 'numeric' }
  return (
    <Sheet title={t('edit.title')} open={open} onClose={onClose} wide>
      <form className="mt-5 grid gap-5" noValidate onSubmit={submit}>
        <ErrorSummary title={t('edit.problem')} errors={errors} attempt={attempt} />
        {field('name', t('find.name'), { maxLength: 120 })}
        <div className="g2">
          {field('area', t('find.area'), { as: 'select', options: AREAS.map((a) => [a, a]) })}
          {field('type', t('find.who'), { as: 'select', options: [['', t('common.notKnownYet')], ...Object.entries(t('type', { returnObjects: true }))] })}
        </div>
        {field('address', t('edit.address'), { maxLength: 300 })}
        {field('operator', t('edit.operator'), { maxLength: 120 })}
        <div className="g2">
          {field('rent', t('edit.rent'), { as: Money })}
          {field('rentDate', t('edit.rentDate'), { type: 'date' })}
          {field('deposit', t('edit.deposit'), { as: Money })}
          {field('walkMinutes', t('edit.walk'), numbers)}
          {FACTS.map((k) => <div key={k}>{field(k, t(`facts.${k}`), { maxLength: 120 })}</div>)}
          {field('phone', t('edit.phone'), { type: 'tel', inputMode: 'numeric', maxLength: 10 })}
          {field('googlePlaceId', t('edit.place'), {})}
        </div>
        {field('from', t('edit.source'), { hint: t('edit.sourceHint'), maxLength: 300 })}
        {field('checkedOn', t('edit.checked'), { type: 'date', max: todayInIndia() })}
        {pg.owners?.length > 0 && (
          <div>
            <p className="fl">{t('edit.owners')}</p>
            <ul className="grid justify-items-start gap-2">{pg.owners.map((o) => <li key={o.id}><Pane arrow="next" to={`/staff/claims/${o.id}`}>{o.name}, {t(`claim.roles.${o.role}`)}</Pane></li>)}</ul>
          </div>
        )}
        <div className="sheet-end">
          {save.isError && <p role="alert" className="err">{t(save.error.code === 'already_listed' ? 'edit.already_listed' : 'edit.failed')}</p>}
          <Button busy={save.isPending}>{t('edit.save')}</Button>
        </div>
      </form>
    </Sheet>
  )
}
