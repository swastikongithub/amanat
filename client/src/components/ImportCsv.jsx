import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Button } from './Button.jsx'
import { Sheet, useLast } from './Sheet.jsx'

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
      <Button busy={busy} onClick={() => input.current.click()}>{t('staff.import')}</Button>
      <input
        ref={input} type="file" accept=".csv,text/csv" hidden aria-label={t('staff.import')}
        onChange={(e) => { const [chosen] = e.target.files; e.target.value = ''; if (chosen) start(chosen) }}
      />
    </>
  )
}

// Some of them look like PGs on the list. They may be other buildings, so staff decide.
function Similar({ file, run }) {
  const { t } = useTranslation()
  const rows = run.error?.code === 'csv_similar' ? run.error.details.rows : null
  const last = useLast(rows)
  if (!last) return null
  const close = () => run.reset()
  return (
    <Sheet title={t('staff.similarTitle', { count: last.length })} open={!!rows} onClose={close}>
      <p className="mt-2 text-soft">{t('staff.similarText')}</p>
      <ul className="mt-4">
        {last.map(({ row, name, like }) => (
          <li key={row} className="li">{t('staff.similarRow', { row, name, like: like.map((p) => `${p.name}, ${p.area} (${p.address || t('staff.noAddress')})`).join('; ') })}</li>
        ))}
      </ul>
      <div className="sheet-end">
        <button className="btn" onClick={() => run.mutate({ file, confirm: true })}>{t('staff.addAnyway')}</button>
        <button className="btn2" onClick={close}>{t('staff.cancel')}</button>
      </div>
    </Sheet>
  )
}

export const ImportResult = (props) => <><Similar {...props} /><Result {...props} /></>

function Result({ file, run }) {
  const { t } = useTranslation()
  if (run.isSuccess) return <p role="status" className="note mt-6">{t('staff.imported', { count: run.data.added })}</p>
  if (!run.isError) return null

  const { code, status, details } = run.error
  if (code === 'csv_similar') return null
  const problem = ({ row, field, problem: kind, value }) => t('staff.row', {
    row, text: t(`problems.${kind}`, { field: field && t(`columns.${field}`, field), column: field, value }),
  })
  return (
    <div className="err mt-6" role="alert">
      <p className="font-semibold">
        {code === 'csv_invalid' ? t('staff.nothing', { count: details.rows.length, file: file.name })
          : status === 0 ? t('common.offlineSend') : status === 413 || status === 415 ? t('staff.notCsv') : t('staff.importFailed')}
      </p>
      {code === 'csv_invalid' && <ul className="mt-1">{details.rows.map((e, i) => <li key={i} className="wrap-anywhere">{capital(problem(e))}</li>)}</ul>}
    </div>
  )
}
