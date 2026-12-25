import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { FindPhone } from '../components/FindPhone.jsx'
import { ON_SKY, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { hasLights } from '../lib/facts.js'
import { useWaysOut } from '../lib/filters.js'
import { narrow } from '../lib/find.js'
import { lastSearch, savedList, useAllPgs, usePgList } from '../lib/pgList.js'
import { phone, usePhone } from '../lib/phone.js'
import { useMe } from '../lib/session.js'
import { SKIES, cssSky, keepSkies, readable, skiesOf } from '../lib/skies.js'
import { useOnline } from '../lib/stored.js'
import { useTopSky } from '../lib/top.js'

// The row on the water is only for computers, so a phone never loads its code. A computer asks for it at once, together with everything else.
// Without internet it may be missing when someone turns a phone. Then the list of the phone stays, which works at every width.
const loadWide = () => import('../components/FindWide.jsx').catch(() => ({ default: FindPhone }))
if (!phone.matches) loadWide()
const FindWide = lazy(loadWide)

const NONE = []

// Everything that Find a PG knows, for both layouts.
function useFind() {
  const { data: me } = useMe()
  const online = useOnline()
  const lastList = savedList.use()
  const { filters, sort, list, whole, known, change } = usePgList()
  const { search } = useLocation()

  useEffect(() => { if (whole.data) savedList.set({ at: whole.dataUpdatedAt, ...whole.data }) }, [whole.data])
  useEffect(() => { lastSearch.set(search) }, [search])

  // While it tries again, what went wrong stays on the page.
  const [error, setError] = useState(null)
  if (list.error && list.error !== error) setError(list.error)
  if (error && list.isSuccess) setError(null)

  const offline = !online || error?.status === 0
  const kept = useMemo(() => lastList && narrow(lastList, filters), [lastList, JSON.stringify(filters)])
  const saved = offline && !known && kept
  const shown = saved || list.data
  const loading = useLoading(!shown && !error && list.isPending && online, ON_SKY)
  const filtered = Object.values(filters).some(Boolean)
  const ratings = me?.ratings ?? !!shown?.sort
  const usual = ratings ? 'deposit' : 'walk'

  const pgs = loading ? NONE : shown?.pgs ?? NONE
  const skies = useMemo(() => { const own = skiesOf(pgs.map((pg) => pg.id)); return new Map(pgs.map((pg, i) => [pg.id, own[i]])) }, [pgs])
  useEffect(() => keepSkies(skies), [skies])

  const nothing = !!shown && !loading && !pgs.length
  const all = useAllPgs(filters.q, nothing && filtered)
  const ways = useWaysOut(filters, nothing && filtered && all.data?.pgs)
  return {
    pgs, skies, filters, filtered, loading, offline, ways, onChange: change,
    // The order of the list, and what someone asked for: '' for the usual one.
    sort: sort || shown?.sort || usual, asked: sort, usual,
    // Without ratings there is nothing about deposits or reviews to choose.
    orders: ratings ? ['deposit', 'walk', 'cost', 'reviews'] : ['walk', 'cost'],
    ratings,
    lights: loading ? me?.ratings : pgs.some(hasLights),
    total: loading ? undefined : shown?.total,
    whole: whole.data?.total ?? lastList?.total,
    savedAt: offline && shown ? lastList?.at : undefined,
    error: shown || loading ? null : error ?? { status: 0 },
    trying: list.isFetching,
    retry: () => list.refetch(),
  }
}

// The sky of a computer, for the moment until its code is there.
const sky = readable(SKIES.Dusk, 0.25)
function Dark() {
  const { t } = useTranslation()
  useTopSky(sky)
  return <Page title={t('find.title')} className="min-h-svh"><section className="first" style={{ background: cssSky(sky, 0.7) }} /></Page>
}

export default function FindPg() {
  const isPhone = usePhone()
  const find = useFind()
  return isPhone ? <FindPhone {...find} /> : <Suspense fallback={<Dark />}><FindWide {...find} /></Suspense>
}
