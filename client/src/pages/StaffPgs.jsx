import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EditPg } from '../components/EditPg.jsx'
import { ImportButton, ImportResult, useImport } from '../components/ImportCsv.jsx'
import { Lines, Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Problem } from '../components/Problem.jsx'
import { useLast } from '../components/Sheet.jsx'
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
        <table className="t with-controls mt-8">
          <thead><tr><th scope="col" className="w-24/100">{t('find.pg')}</th><th scope="col" className="w-1/5">{t('staff.area')}</th><th scope="col" className="w-14/100">{t('staff.rent')}</th><th scope="col" className="w-21/100">{t('staff.checked')}</th><th scope="col" className="w-21/100">{t('staff.status')}</th></tr></thead>
          <tbody>
            {pgs.map((pg) => (
              <tr key={pg.id}>
                <th scope="row" className="wrap-anywhere"><Pane quiet arrow="next" aria-haspopup="dialog" onClick={() => onEdit(pg)}>{pg.name}</Pane></th>
                <td>{pg.area}</td>
                <td>{pg.rent ? inr(pg.rent) : t('common.notKnown')}</td>
                <td>{pg.checkedOn ? showDate(pg.checkedOn) : t('common.notKnown')}</td>
                <td>
                  <select className="in short min-w-46" aria-label={t('staff.statusLabel', { name: pg.name })} value={shown(pg)} onChange={(e) => save.mutate({ pg, status: e.target.value })}>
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
  const shown = useLast(editing)
  const list = useQuery({ queryKey: ['staff', 'pgs'], queryFn: () => api('/staff/pgs') })
  const pending = useLoading(list.isPending)
  const { file, run, start } = useImport()
  return (
    <Page title={t('staff.title')}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1>{t('staff.title')}</h1>
        <ImportButton start={start} busy={run.isPending} />
      </div>
      <ImportResult file={file} run={run} />
      {pending && <Shapes className="mt-8"><Lines n={5} /></Shapes>}
      {list.isError && !list.data && <Problem small title={t('staff.failed')} error={list.error} retry={() => list.refetch()} />}
      {list.data?.pgs.length === 0 && <p className="lead mt-8">{t('staff.empty')}</p>}
      {!pending && list.data?.pgs.length > 0 && <List pgs={list.data.pgs} onEdit={setEditing} />}
      <Suggestions />
      {/* As long as the PG is the same, what was typed stays. Once it has changed, the form begins with the new facts. */}
      {shown && <EditPg key={JSON.stringify(shown)} pg={shown} open={!!editing} onClose={() => setEditing(null)} />}
    </Page>
  )
}

export default function StaffPgs() {
  const { t } = useTranslation()
  return <StaffOnly title={t('staff.title')} roles={['admin']}><StaffList /></StaffOnly>
}
