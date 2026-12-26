import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { api } from '../lib/api.js'
import { aboutOf, answerOf } from '../lib/facts.js'
import { marked } from '../lib/find.js'
import { panesOf } from '../lib/light.js'
import { skiesOf } from '../lib/skies.js'
import { Icon } from './Icon.jsx'
import { Lights } from './Lights.jsx'
import { Pane } from './Pane.jsx'
import { Sheet } from './Sheet.jsx'

const MOST = 8
const PAUSE = 250 // ms after the last letter

function Found({ pg, sky, typed, onClose, onPick }) {
  const { t } = useTranslation()
  const [Tag, does] = onPick ? ['button', { type: 'button', onClick: () => { onPick(pg); onClose() } }] : [Link, { to: `/pgs/${pg.id}`, state: { sky }, onClick: onClose }]
  return (
    <li>
      <Tag className="found" {...does}>
        <Lights sky={sky} panes={panesOf(pg.record)} className="h-15 w-18 shrink-0 rounded-[12px]" />
        <span>
          <span className="block">{marked(pg.name, typed).map(([text, found], i) => (found ? <b key={i}>{text}</b> : text))}</span>
          <span className="s block">{onPick ? pg.area : `${aboutOf(t, pg)}. ${answerOf(t, pg)}`}</span>
        </span>
      </Tag>
    </li>
  )
}

// Finds one PG by its name, from every page. What was typed is still there the next time.
// onPick: a form asks for a PG. Then a result is chosen, and no page opens. not: ids that cannot be chosen.
export function Search({ open, onClose, onPick, not = [] }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const wait = setTimeout(() => setQ(name.trim()), name.trim() ? PAUSE : 0)
    return () => clearTimeout(wait)
  }, [name])
  const { data, error, isPlaceholderData } = useQuery({ queryKey: ['pgs', 'search', q], queryFn: () => api(`/pgs?q=${encodeURIComponent(q)}`), enabled: open && !!q, placeholderData: keepPreviousData })
  // The shorter the name, the more of it was typed: "pg 1" finds Test PG 1 before Test PG 11.
  const pgs = q ? (data?.pgs ?? []).filter((pg) => !not.includes(pg.id)).toSorted((a, b) => a.name.length - b.name.length) : []
  const found = pgs.slice(0, MOST)
  const skies = skiesOf(found.map((pg) => pg.id))
  const all = `/pgs?q=${encodeURIComponent(name.trim())}`
  const wrong = { 0: 'search.offline', 429: 'common.tooMany' }
  // The results of the last name stay until the new ones are there, but they say nothing about the new name.
  const says = error ? t(wrong[error.status] ?? 'search.failed') : q && data && !isPlaceholderData ? t(pgs.length ? 'search.found' : 'search.none', { count: pgs.length, name: q }) : t('search.hint')
  // In a search field, Escape would first empty it. Here it closes the sheet, and what was typed stays.
  const leave = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
  const submit = (e) => { e.preventDefault(); if (name.trim() && !onPick) { onClose(); navigate(all) } }
  return (
    <Sheet title={t('search.title')} open={open} onClose={onClose} bare className="search">
      <form className="flex items-center gap-4" onSubmit={submit}>
        <span className="pre flex-1">
          <Icon name="search" />
          <input className="in" type="search" data-first enterKeyHint="search" autoComplete="off" maxLength={100} aria-label={t('find.name')} placeholder={t('find.anyName')} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={leave} />
        </span>
        <Pane onClick={onClose}>{t('common.close')}</Pane>
      </form>
      <p role="status" className="s mt-5">{says}</p>
      <ul className="mt-1">{found.map((pg, i) => <Found key={pg.id} pg={pg} sky={skies[i]} typed={q} onClose={onClose} onPick={onPick} />)}</ul>
      {pgs.length > MOST && onPick && <p className="s mt-3">{t('search.more', { shown: MOST })}</p>}
      {pgs.length > MOST && !onPick && <Pane arrow="next" to={all} className="mt-3" onClick={onClose}>{t('search.all', { count: data.total })}</Pane>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-line pt-4">
        <p>{t('search.missing')}</p>
        <Pane arrow="next" to="/pgs/new" onClick={onClose}>{t('find.tell')}</Pane>
      </div>
    </Sheet>
  )
}
