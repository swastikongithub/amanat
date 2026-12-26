import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { askOf } from '../lib/facts.js'
import { AREAS } from '../lib/find.js'
import { showDay } from '../lib/format.js'
import { Button } from './Button.jsx'
import { Field } from './Field.jsx'
import { Lines, Shapes } from './Loading.jsx'
import { Pane } from './Pane.jsx'
import { Problem } from './Problem.jsx'
import { Sheet, useLast } from './Sheet.jsx'

function Suggestion({ item, act, busy }) {
  const { t } = useTranslation()
  const [area, setArea] = useState(AREAS.includes(item.area) ? item.area : '')
  return (
    <tr>
      <th scope="row" className="wrap-anywhere">
        {item.name}
        <span className="s block font-normal">{[item.type ? t(`type.${item.type}`) : askOf(t, item), item.landmark && t('suggested.near', { landmark: item.landmark })].filter(Boolean).join('. ')}</span>
        {item.similar.map((p) => <span key={`${p.name}${p.address}`} className="s block font-normal">{t('suggested.like', { like: `${p.name}, ${p.address || t('staff.noAddress')}` })}</span>)}
      </th>
      <td>
        <select className="in short" aria-label={t('suggested.areaFor', { name: item.name })} value={area} onChange={(e) => setArea(e.target.value)}>
          {!area && <option value="">{t('suggested.chooseArea')}</option>}
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </td>
      <td>{t(`add.${item.howKnown}`)}</td>
      <td>{showDay(item.createdAt)}</td>
      <td>
        <div className="flex flex-wrap items-center gap-2">
          <Pane busy={busy} notYet={!area && t('suggested.areaFirst')} aria-label={t('suggested.addLabel', { name: item.name })} onClick={() => act({ item, to: 'add', body: { area } })}>{t('suggested.add')}</Pane>
          <Pane arrow="next" aria-haspopup="dialog" aria-label={t('suggested.declineLabel', { name: item.name })} onClick={() => act({ item, to: 'ask' })}>{t('suggested.decline')}</Pane>
        </div>
      </td>
    </tr>
  )
}

export function Suggestions() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [asking, setAsking] = useState(null)
  const last = useLast(asking)
  const [reason, setReason] = useState('')
  const list = useQuery({ queryKey: ['staff', 'suggestions'], queryFn: () => api('/staff/suggestions') })
  const decide = useMutation({
    mutationFn: ({ item, to, body }) => api(`/staff/suggestions/${item.id}/${to}`, { method: 'POST', body }),
    onSuccess: () => { setAsking(null); setReason(''); return client.invalidateQueries({ queryKey: ['staff'] }) },
  })
  const act = (step) => {
    if (step.to !== 'ask') return decide.mutate(step)
    // A reason belongs to one PG only.
    if (step.item.id !== last?.id) setReason('')
    setAsking(step.item)
  }
  const items = list.data?.suggestions
  return (
    <section className="mt-18">
      <h2>{t('suggested.title')}</h2>
      <p className="mt-2">{t('suggested.text')}</p>
      <p role="status" className={decide.isSuccess ? 'mt-5 font-semibold' : undefined}>
        {decide.isSuccess && t(decide.variables.to === 'add' ? 'suggested.added' : 'suggested.declined', { name: decide.variables.item.name })}
      </p>
      {decide.isError && <p role="alert" className="err mt-5">{t(decide.error.code === 'already_listed' ? 'edit.already_listed' : 'suggested.failed')}</p>}
      {list.isPending && <Shapes className="mt-6"><Lines n={2} /></Shapes>}
      {list.isError && !items && <Problem small title={t('suggested.loadFailed')} error={list.error} retry={() => list.refetch()} />}
      {items?.length === 0 && <p className="lead mt-6">{t('suggested.none')}</p>}
      {items?.length > 0 && (
        <div className="wide-t" role="region" aria-label={t('suggested.title')} tabIndex={0}>
          <table className="t with-controls mt-6">
            <thead><tr><th scope="col" className="w-3/10">{t('find.pg')}</th><th scope="col" className="w-1/5">{t('staff.area')}</th><th scope="col">{t('suggested.knows')}</th><th scope="col">{t('suggested.sent')}</th><th scope="col" className="w-1/5"><span className="sr-only">{t('suggested.add')}</span></th></tr></thead>
            <tbody>{items.map((item) => <Suggestion key={item.id} item={item} act={act} busy={decide.isPending && decide.variables.item.id === item.id} />)}</tbody>
          </table>
        </div>
      )}
      {last && (
        <Sheet title={t('suggested.why', { name: last.name })} open={!!asking} onClose={() => setAsking(null)}>
          <form className="mt-5 grid gap-5" onSubmit={(e) => { e.preventDefault(); decide.mutate({ item: last, to: 'decline', body: { reason } }) }}>
            <Field label={t('suggested.whyHint')} required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
            <Button busy={decide.isPending} notYet={!reason.trim() && t('suggested.reasonFirst')}>{t('suggested.decline')}</Button>
          </form>
        </Sheet>
      )}
    </section>
  )
}
