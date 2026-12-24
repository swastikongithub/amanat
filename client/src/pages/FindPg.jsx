import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CompareTray } from '../components/CompareTray.jsx'
import { FilterSheet, OrderSheet, useWayOut } from '../components/Filters.jsx'
import { FirstScreen } from '../components/FirstScreen.jsx'
import { Icon } from '../components/Icon.jsx'
import { Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { LoadingCards, PgCard } from '../components/PgCard.jsx'
import { showDay } from '../lib/format.js'
import { SECONDS, loadGsap } from '../lib/motion.js'
import { useAllPgs, usePgList } from '../lib/pgList.js'
import { usePicks } from '../lib/picks.js'
import { byWalk, startOf } from '../lib/row.js'
import { useMe } from '../lib/session.js'
import { skiesOf } from '../lib/skies.js'
import { stored, useOnline } from '../lib/stored.js'

const saved = stored('amanat.list', null)
const lastPg = stored('amanat.chosen', null, 'sessionStorage')
const NONE = []

// Why no PG stands in the row, in the place of the name, and the one step that helps.
function Instead({ title, text, role, children }) {
  return <div className="instead" role={role}><div><h2>{title}</h2><p>{text}</p></div><div className="first-act">{children}</div></div>
}

// Shapes in the places of the name, the facts and the button.
const Coming = () => (
  <Shapes className="coming">
    <div className="first-name"><b className="sk" /></div>
    <div className="facts"><b className="sk" /><b className="sk" /></div>
    <div className="first-act"><b className="sk" /></div>
  </Shapes>
)

// When a filter or the order changes, the cards move to their new places. Call `keep` before the change, while the old cards still stand there.
// GSAP loads when the first sheet opens, so that nobody waits for it. Without it, the new list is simply there.
const MOST_MOVING = 60
function useMovingCards(grid, pgs, wanted) {
  const [tools, setTools] = useState(null)
  const before = useRef(null)
  const moving = useRef(null)
  useEffect(() => { if (wanted) loadGsap().then(setTools, () => {}) }, [wanted])
  useLayoutEffect(() => {
    if (!before.current || !grid.current) return
    const state = before.current
    before.current = null
    moving.current?.revert()
    moving.current = tools.gsap.context(() => {
      tools.Flip.from(state, {
        targets: grid.current.children, duration: SECONDS.filter, ease: 'calm',
        onEnter: (cards) => tools.gsap.fromTo(cards, { opacity: 0 }, { opacity: 1, duration: SECONDS.filter, clearProps: 'opacity' }),
      })
    })
  }, [pgs])
  useEffect(() => () => moving.current?.revert(), [])
  return () => { if (tools && grid.current && pgs.length <= MOST_MOVING) before.current = tools.Flip.getState(grid.current.children) }
}

export default function FindPg() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const picks = usePicks()
  const online = useOnline()
  const lastList = saved.use()
  const { filters, sort, list, change: set } = usePgList()
  const [ask, setAsk] = useState(null)

  useEffect(() => {
    if (list.data && !list.isPlaceholderData) saved.set({ at: Date.now(), ...list.data })
  }, [list.data, list.isPlaceholderData])

  const offline = !online || list.error?.status === 0
  const fresh = list.isSuccess && !list.isPlaceholderData
  const shown = offline ? (fresh ? list.data : lastList) : list.data
  const loading = useLoading(!shown && list.isPending && online)
  const failed = !shown && !loading
  const filtered = Object.values(filters).some(Boolean)
  const ratings = me?.ratings ?? !!shown?.sort

  const pgs = loading ? NONE : shown?.pgs ?? NONE
  const grid = useRef(null)
  const keep = useMovingCards(grid, pgs, !!ask)
  const change = (part) => { keep(); set(part) }
  const row = useMemo(() => byWalk(pgs), [pgs])
  const skies = useMemo(() => { const own = skiesOf(pgs.map((pg) => pg.id)); return new Map(pgs.map((pg, i) => [pg.id, own[i]])) }, [pgs])
  const chosen = startOf(row, lastPg.use())

  const nothing = !!shown && !loading && !pgs.length
  const all = useAllPgs(filters.q, nothing && filtered)
  const way = useWayOut(filters, nothing && filtered && all.data?.pgs)
  const total = loading ? undefined : shown?.total

  const instead = () => {
    if (failed) {
      const [title, text] = offline ? ['common.offline', 'common.offlineText'] : ['find.failed', list.error?.status === 429 ? 'common.tooMany' : 'common.ourFault']
      return <Instead role="alert" title={t(title)} text={`${t(text)} ${t('find.keptFilters')}`}><button type="button" className="btn" onClick={() => list.refetch()}>{t('common.tryAgain')}</button></Instead>
    }
    if (!filtered) return <Instead title={t('find.empty')} text={t('find.emptyText')}><Link className="btn" to="/pgs/new">{t('find.tell')}</Link></Instead>
    const everything = { q: '', area: '', who: '', max: '' }
    return <Instead title={t('find.none')} text={way?.why}><button type="button" className="btn" onClick={() => change(way?.change ?? everything)}>{way?.action ?? t('find.clear')}</button></Instead>
  }
  return (
    <Page title={t('find.title')} className="">
      <FirstScreen
        pgs={row} skies={skies} chosen={chosen} onChoose={(i) => lastPg.set(row[i].id)} value={filters} total={total} loading={loading} launch={!ratings} onOpen={setAsk}
        note={offline && lastList && <p className="saved" role="status">{t('find.offline', { date: showDay(lastList.at, { day: 'numeric', month: 'long' }) })}</p>}
      >
        {loading ? <Coming /> : instead()}
      </FirstScreen>

      {(loading || pgs.length > 0) && (
        <section className="list" id="list" tabIndex={-1} aria-label={t('find.pgs')}>
          <div className="list-top">
            <h2 aria-live="polite">{loading ? <b className="sk m-0! h-7! w-32" /> : t(filtered ? 'find.pgs' : 'find.all', { count: total })}</h2>
            {!loading && <button type="button" className="choice" aria-haspopup="dialog" aria-describedby="ask-sort" onClick={() => setAsk('sort')}><u>{t(`find.order.${sort || shown.sort || 'cost'}`)}</u><Icon name="down" /></button>}
          </div>
          {loading ? <Shapes label={t('find.loading')}><ul className="cards"><LoadingCards /></ul></Shapes>
            : <ul ref={grid} className="cards">{pgs.map((pg) => <PgCard key={pg.id} pg={pg} sky={skies.get(pg.id)} picked={picks.some((p) => p.id === pg.id)} />)}</ul>}
          {total > pgs.length && <p className="mt-10">{t('find.firstOnes', { shown: pgs.length, count: total })}</p>}
          <p className="missing">{t('find.missing')} <Link className="lnk" to="/pgs/new">{t('find.tell')}</Link></p>
          <CompareTray />
        </section>
      )}

      {/* What each choice of the sentence asks, for screen readers. */}
      <div hidden>{['q', 'who', 'area', 'max', 'sort'].map((key) => <span key={key} id={`ask-${key}`}>{t(`find.ask.${key}`)}</span>)}</div>
      <FilterSheet ask={ask === 'sort' ? null : ask} filters={filters} total={total} launch={!ratings} onChange={change} onClose={() => setAsk(null)} />
      <OrderSheet open={ask === 'sort'} sort={sort || shown?.sort || 'cost'} ratings={ratings} total={total} onChange={change} onClose={() => setAsk(null)} />
    </Page>
  )
}
