import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { FindPhone } from '../components/FindPhone.jsx'
import { ON_SKY, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { Tour } from '../components/Tour.jsx'
import { hasLights, savedWords } from '../lib/facts.js'
import { useWaysOut } from '../lib/filters.js'
import { ordersOf, recall, usualOrder } from '../lib/find.js'
import { lastSearch, savedList, useAllPgs, usePgList } from '../lib/pgList.js'
import { phone, usePhone } from '../lib/phone.js'
import { useMe } from '../lib/session.js'
import { SKIES, cssSky, keepSkies, readable, skiesOf } from '../lib/skies.js'
import { useOnline } from '../lib/stored.js'
import { useTopSky } from '../lib/top.js'

// The row on the water is only for computers, so a phone never loads its code. A computer asks for it at once, together with everything else.
// Without internet it may be missing when someone turns a phone. Then the list of the phone stays, which works at every width.
let Wide
const loadWide = () => import('../components/FindWide.jsx').catch(() => ({ default: FindPhone })).then((code) => { Wide = code.default; return code })
if (!phone.matches) loadWide()
const LazyWide = lazy(loadWide)

const NONE = []

// Everything that Find a PG knows, for both layouts.
function useFind() {
  const { t } = useTranslation()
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
  if (error && known) setError(null)

  const offline = !online || error?.status === 0
  const kept = useMemo(() => lastList && recall(lastList, filters, sort), [lastList, JSON.stringify(filters), sort])
  // Without internet, or when the fault is ours, the last list is better than nothing. The page says from when it is.
  const saved = (offline || error?.status >= 500) && !known && kept
  const shown = saved || list.data
  const loading = useLoading(!shown && !error && list.isPending && online, ON_SKY)
  const filtered = Object.values(filters).some(Boolean)
  const ratings = me?.ratings ?? !!shown?.sort
  const usual = usualOrder(ratings)
  const orders = ordersOf(ratings)
  const asked = orders.includes(sort) ? sort : ''

  const pgs = loading ? NONE : shown?.pgs ?? NONE
  const skies = useMemo(() => { const own = skiesOf(pgs.map((pg) => pg.id)); return new Map(pgs.map((pg, i) => [pg.id, own[i]])) }, [pgs])
  useEffect(() => keepSkies(skies), [skies])

  const nothing = !!shown && !loading && !pgs.length
  const all = useAllPgs(filters.q, nothing && filtered)
  const ways = useWaysOut(filters, nothing && filtered && all.data?.pgs)
  return {
    pgs, skies, filters, filtered, loading, offline, ways, onChange: change,
    // The order of the list, and what someone asked for: '' for the usual one.
    sort: asked || shown?.sort || usual, asked, usual, orders, ratings,
    lights: loading ? me?.ratings : pgs.some(hasLights),
    total: loading ? undefined : shown?.total,
    whole: whole.data?.total ?? lastList?.total,
    note: lastList && shown && (offline || saved) && savedWords(t, lastList.at, offline),
    error: shown || loading ? null : error ?? { status: 0 },
    trying: list.isFetching,
    retry: () => list.refetch(),
  }
}

// The sky of a computer, for the moment until its code is there. The page is long already, so that a reload finds its place.
const sky = readable(SKIES.Dusk, 0.25)
function Dark() {
  const { t } = useTranslation()
  useTopSky(sky)
  return <Page title={t('find.title')} className="min-h-svh"><section className="first" style={{ background: cssSky(sky, 0.7) }} /><div className="h-[300vh]" /></Page>
}

export default function FindPg() {
  const isPhone = usePhone()
  const find = useFind()
  // Once its code is there it is shown at once: waiting even for a moment would make the page short, and Back would lose its place.
  const [View] = useState(() => Wide ?? LazyWide)
  return (
    <>
      <Tour ready={find.pgs.length > 0} lights={find.lights} />
      {isPhone ? <FindPhone {...find} /> : <Suspense fallback={<Dark />}><View {...find} /></Suspense>}
    </>
  )
}
