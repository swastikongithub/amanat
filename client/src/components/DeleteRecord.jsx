import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { api } from '../lib/api.js'

// For a wrong PG, or a record that is not needed any more. It cannot come back, so it asks first.
export function DeleteRecord({ stay }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [asking, setAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => api(`/stays/${stay.id}`, { method: 'DELETE', body: { sure: true } }),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['stays'] }); navigate('/me') },
  })
  if (!asking) return <button type="button" className="lnk mt-4" onClick={() => setAsking(true)}>{t('start.delete')}</button>
  return (
    <div className="err mt-5" role="alert">
      <p className="font-semibold wrap-anywhere">{t('start.deleteSure', { name: stay.pg.name })}</p>
      <p>{t('start.deleteText')}</p>
      <div className="mt-4 grid gap-3">
        <button type="button" className="btn keep danger" disabled={remove.isPending} onClick={() => remove.mutate()}>{t(remove.isPending ? 'settings.deleting' : 'start.deleteAll')}</button>
        <button type="button" className="btn2 tall" onClick={() => setAsking(false)}>{t('start.keep')}</button>
      </div>
      {remove.isError && <p className="bad mt-3">{t(remove.error.code === 'locked' ? 'start.deleteLocked' : 'start.deleteFailed')}</p>}
    </div>
  )
}
