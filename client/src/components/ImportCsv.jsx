import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Sheet } from './Sheet.jsx'

const capital = (text) => text[0].toUpperCase() + text.slice(1)

export function useImport() {
  const client = useQueryClient()
  const [file, setFile] = useState(null)
  const run = useMutation({
    mutationFn: async ({ file: chosen, confirm }) => api(`/staff/pgs/import${confirm ? '?confirm=yes' : ''}`, { method: 'POST', csv: await chosen.text() || ' ' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['staff'] }),
  })
  return { file, run, start: (chosen) => { setFile(chosen); run.mutate({ file: chosen }) } }
}

export function ImportButton({ start, busy }) {
  const { t } = useTranslation()
  const input = useRef(null)
  return (
    <>
      <button className="btn" disabled={busy} onClick={() => input.current.click()}>{t(busy ? 'staff.importing' : 'staff.import')}</button>
      <input
        ref={input} type="file" accept=".csv,text/csv" hidden aria-label={t('staff.import')}
        onChange={(e) => { const [chosen] = e.target.files; e.target.value = ''; if (chosen) start(chosen) }}
      />
    </>
  )
}

export function ImportResult({ file, run }) {
  const { t } = useTranslation()
  if (run.isSuccess) return <p role="status" className="note mt-6">{t('staff.imported', { count: run.data.added })}</p>
  if (!run.isError) return null

  const { code, status, details } = run.error
  if (code === 'csv_similar') {
    const close = () => run.reset()
    return (
      <Sheet title={t('staff.similarTitle', { count: details.rows.length })} onClose={close}>
        <p className="mt-3">{t('staff.similarText')}</p>
        <ul className="mt-4">
          {details.rows.map(({ row, name, like }) => (
            <li key={row} className="li">{t('staff.similarRow', { row, name, like: like.map((p) => `${p.name}, ${p.area} (${p.address || t('staff.noAddress')})`).join('; ') })}</li>
          ))}
        </ul>
        <button className="btn mt-6" onClick={() => run.mutate({ file, confirm: true })}>{t('staff.addAnyway')}</button>
        <button className="btn2 full soft mt-2.5" onClick={close}>{t('staff.cancel')}</button>
      </Sheet>
    )
  }
  const problem = ({ row, field, problem: kind, value }) => t('staff.row', {
    row, text: t(`problems.${kind}`, { field: field && t(`columns.${field}`, field), column: field, value }),
  })
  return (
    <div className="err mt-6" role="alert">
      <p className="font-semibold">
        {code === 'csv_invalid' ? t('staff.nothing', { count: details.rows.length, file: file.name })
          : status === 0 ? t('common.offlineText') : status === 413 || status === 415 ? t('staff.notCsv') : t('staff.importFailed')}
      </p>
      {code === 'csv_invalid' && <ul className="mt-1">{details.rows.map((e, i) => <li key={i} className="wrap-anywhere">{capital(problem(e))}</li>)}</ul>}
    </div>
  )
}
