import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../lib/api.js'
import { Icon } from './Icon.jsx'
import { Row } from './Row.jsx'
import { Sheet } from './Sheet.jsx'

const MOST = 8

// Finds one PG by its name, from every page. What was typed is still there the next time.
export function Search({ open, onClose }) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const q = name.trim()
  const { data, error } = useQuery({ queryKey: ['pgs', 'search', q], queryFn: () => api(`/pgs?q=${encodeURIComponent(q)}`), enabled: open && !!q, placeholderData: keepPreviousData })
  const found = q ? data?.pgs ?? [] : []
  // In a search field, Escape would first empty it. Here it closes the sheet, and what was typed stays.
  const leave = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
  return (
    <Sheet title={t('search.title')} open={open} onClose={onClose}>
      <span className="pre mt-5">
        <Icon name="search" />
        <input className="in" type="search" data-first enterKeyHint="search" autoComplete="off" maxLength={100} aria-label={t('find.name')} placeholder={t('find.anyName')} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={leave} />
      </span>
      <p role="status" className="s mt-4">{error ? t(error.status === 0 ? 'common.offlineSend' : 'search.failed') : q && data ? t(data.pgs.length ? 'search.found' : 'search.none', { count: data.pgs.length, name: q }) : t('search.hint')}</p>
      <ul className="mt-1">
        {found.slice(0, MOST).map((pg) => <Row key={pg.id} to={`/pgs/${pg.id}`} title={pg.name} text={`${t(`type.${pg.type}`)}, ${pg.area}`} onClick={onClose} />)}
      </ul>
      <p className="mt-4">{t('search.missing')} <Link className="lnk" to="/pgs/new" onClick={onClose}>{t('find.tell')}</Link></p>
    </Sheet>
  )
}
