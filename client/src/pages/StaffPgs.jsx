import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EditPg } from '../components/EditPg.jsx'
import { ImportButton, ImportResult, useImport } from '../components/ImportCsv.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { Suggestions } from '../components/Suggestions.jsx'
import { api } from '../lib/api.js'
import { inr, showDate } from '../lib/format.js'

function List({ pgs, onEdit }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const statuses = t('staff.statuses', { returnObjects: true })
  const save = useMutation({
    mutationFn: ({ pg, status }) => api(`/staff/pgs/${pg.id}/status`, { method: 'PUT', body: { status } }),
    onSettled: () => client.invalidateQueries({ queryKey: ['staff', 'pgs'] }),
  })
  const about = save.variables && { name: save.variables.pg.name, status: statuses[save.variables.status] }
  const shown = (pg) => (save.isPending && save.variables.pg.id === pg.id ? save.variables.status : pg.status)
  return (
    <>
      <p role="status" className="sr-only">{save.isSuccess && t('staff.statusSaved', about)}</p>
      {save.isError && <p role="alert" className="err mt-6">{t('staff.statusFailed', about)}</p>}
      <div className="wide-t" role="region" aria-label={t('staff.title')} tabIndex={0}>
        <table className="t mt-8">
          <thead><tr><th scope="col" className="w-24/100">{t('find.pg')}</th><th scope="col" className="w-1/5">{t('staff.area')}</th><th scope="col" className="w-14/100">{t('staff.rent')}</th><th scope="col" className="w-21/100">{t('staff.checked')}</th><th scope="col" className="w-21/100">{t('staff.status')}</th></tr></thead>
          <tbody>
            {pgs.map((pg) => (
              <tr key={pg.id}>
                <th scope="row" className="wrap-anywhere"><button className="lnk -my-2.25 font-semibold" onClick={() => onEdit(pg)}>{pg.name}</button></th>
                <td>{pg.area}</td>
                <td>{pg.rent ? inr(pg.rent) : t('common.notKnown')}</td>
                <td>{pg.checkedOn ? showDate(pg.checkedOn) : t('common.notKnown')}</td>
                <td>
                  <select className="in short -my-2 min-w-46" aria-label={t('staff.statusLabel', { name: pg.name })} value={shown(pg)} onChange={(e) => save.mutate({ pg, status: e.target.value })}>
                    {Object.entries(statuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function StaffList() {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(null)
  const list = useQuery({ queryKey: ['staff', 'pgs'], queryFn: () => api('/staff/pgs') })
  const { file, run, start } = useImport()
  return (
    <Page title={t('staff.title')}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1>{t('staff.title')}</h1>
        <ImportButton start={start} busy={run.isPending} />
      </div>
      <ImportResult file={file} run={run} />
      {list.isPending && <div role="status" aria-label={t('common.loading')} className="mt-8">{[1, 2, 3, 4, 5].map((n) => <b key={n} className="sk h-5" />)}</div>}
      {list.isError && <Problem title={t('staff.failed')} error={list.error} retry={() => list.refetch()} />}
      {list.data?.pgs.length === 0 && <p className="lead mt-8">{t('staff.empty')}</p>}
      {list.data?.pgs.length > 0 && <List pgs={list.data.pgs} onEdit={setEditing} />}
      <Suggestions />
      {editing && <EditPg pg={editing} onClose={() => setEditing(null)} />}
    </Page>
  )
}

export default function StaffPgs() {
  const { t } = useTranslation()
  return <StaffOnly title={t('staff.title')} roles={['admin']}><StaffList /></StaffOnly>
}
