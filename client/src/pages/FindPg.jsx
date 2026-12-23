import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { CompareTray } from '../components/CompareTray.jsx'
import { Filters } from '../components/Filters.jsx'
import { Page } from '../components/Page.jsx'
import { LoadingRows, PgRow } from '../components/PgRow.jsx'
import { Problem } from '../components/Problem.jsx'
import { RecordKey } from '../components/Record.jsx'
import { api } from '../lib/api.js'
import { showDay } from '../lib/format.js'
import { usePicks } from '../lib/picks.js'
import { useMe } from '../lib/session.js'
import { stored, useOnline } from '../lib/stored.js'

const FILTERS = ['q', 'area', 'who', 'max']
const saved = stored('amanat.list', null)

export default function FindPg() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { data: me } = useMe()
  const picks = usePicks()
  const online = useOnline()
  const lastList = saved.use()

  // The filters live in the address, so a search can be shared and the Back button keeps it.
  const value = Object.fromEntries(FILTERS.map((k) => [k, params.get(k) ?? '']))
  const sort = params.get('sort') ?? ''
  const change = (part) => setParams((old) => {
    const next = new URLSearchParams(old)
    for (const [k, v] of Object.entries(part)) { if (v) next.set(k, v); else next.delete(k) }
    return next
  }, { replace: true, preventScrollReset: true })

  // Search shortly after the last key, not on every one.
  const [name, setName] = useState(value.q)
  useEffect(() => {
    if (name === value.q) return
    const wait = setTimeout(() => change({ q: name }), 250)
    return () => clearTimeout(wait)
  }, [name]) // `value` is left out: only typing may start a search here

  const query = new URLSearchParams(Object.entries({ ...value, sort }).filter(([, v]) => v)).toString()
  const list = useQuery({ queryKey: ['pgs', query], queryFn: () => api(`/pgs?${query}`), placeholderData: keepPreviousData })
  useEffect(() => {
    if (list.data && !list.isPlaceholderData) saved.set({ at: Date.now(), ...list.data })
  }, [list.data, list.isPlaceholderData])

  const offline = !online || list.error?.status === 0
  const shown = offline ? (list.isSuccess && !list.isPlaceholderData ? list.data : lastList) : list.data
  const filtered = FILTERS.some((k) => value[k])
  const clear = () => { setName(''); change(Object.fromEntries(FILTERS.map((k) => [k, '']))) }

  return (
    <>
      <Page title={t('find.title')}>
        {offline && lastList && <p className="note mb-6" role="status">{t('find.offline', { date: showDay(lastList.at, { day: 'numeric', month: 'long' }) })}</p>}
        <h1>{t('find.title')}</h1>
        <Filters value={value} name={name} onName={setName} onChange={change} />

        {!shown && list.isPending && (
          <div role="status" aria-label={t('find.loading')} className="mt-10">
            <h2>{t('find.loading')}</h2>
            <ul className="mt-6 border-b border-line"><LoadingRows /></ul>
          </div>
        )}
        {!shown && list.isError && <Problem title={t('find.failed')} text={t('find.keptFilters')} error={list.error} retry={() => list.refetch()} />}
        {shown && (
          <>
            <div className="mt-10 mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <h2 aria-live="polite">{t('find.count', { count: shown.total })}</h2>
              <label className="s flex items-center gap-3 text-ink">
                {t('find.sort')}
                <select className="in short w-56" value={sort || shown.sort || 'cost'} onChange={(e) => change({ sort: e.target.value })}>
                  {me?.ratings && <option value="deposit">{t('find.sortDeposit')}</option>}
                  <option value="cost">{t('find.sortCost')}</option>
                  <option value="walk">{t('find.sortWalk')}</option>
                  {me?.ratings && <option value="reviews">{t('find.sortReviews')}</option>}
                </select>
              </label>
            </div>
            {shown.pgs.length > 0 && (
              <>
                <div className="cols" aria-hidden="true">
                  <span>{t('find.pg')}</span><span>{t('find.deposit')}</span><span>{t('find.wait')}</span><span>{t('find.realCost')}</span><span>{t('find.reviews')}</span><span />
                </div>
                <ul className="border-b border-line">
                  {shown.pgs.map((pg) => <PgRow key={pg.id} pg={pg} picked={picks.some((p) => p.id === pg.id)} />)}
                </ul>
                {shown.pgs.some((pg) => pg.record?.cases) && <RecordKey />}
              </>
            )}
            {!shown.pgs.length && (
              <div className="py-8">
                <p className="lead">{t(filtered ? 'find.none' : 'find.empty')}</p>
                {filtered && <button className="btn2 mt-4" onClick={clear}>{t('find.clear')}</button>}
              </div>
            )}
            <p className="mt-10">{t('find.missing')} <Link className="lnk" to="/pgs/new">{t('find.tell')}</Link></p>
          </>
        )}
      </Page>
      <CompareTray />
    </>
  )
}
