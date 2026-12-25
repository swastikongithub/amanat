import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { api } from '../lib/api.js'
import { Button } from './Button.jsx'
import { Pane } from './Pane.jsx'
import { Sheet } from './Sheet.jsx'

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
  return (
    <>
      <Pane onClick={() => setAsking(true)}>{t('start.delete')}</Pane>
      <Sheet title={t('start.deleteSure', { name: stay.pg.name })} open={asking} onClose={() => setAsking(false)}>
        <p className="mt-3">{t('start.deleteText')}</p>
        {remove.isError && <p role="alert" className="bad mt-3">{t(remove.error.code === 'locked' ? 'start.deleteLocked' : 'start.deleteFailed')}</p>}
        <div className="mt-6 grid gap-2">
          <Button type="button" className="btn danger" busy={remove.isPending} onClick={() => remove.mutate()}>{t('start.deleteAll')}</Button>
          <Button type="button" className="btn2" data-first onClick={() => setAsking(false)}>{t('start.keep')}</Button>
        </div>
      </Sheet>
    </>
  )
}
