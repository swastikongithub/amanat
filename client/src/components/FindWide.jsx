import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { hasLights, savedWords } from '../lib/facts.js'
import { NO_FILTERS } from '../lib/find.js'
import { SECONDS, loadGsap } from '../lib/motion.js'
import { usePicks } from '../lib/picks.js'
import { byWalk, startOf } from '../lib/row.js'
import { stored } from '../lib/stored.js'
import { Button } from './Button.jsx'
import { CompareTray } from './CompareTray.jsx'
import { FilterSheet, OrderSheet } from './Filters.jsx'
import { FirstScreen } from './FirstScreen.jsx'
import { Light } from './Light.jsx'
import { ON_SKY, Shapes } from './Loading.jsx'
import { Page } from './Page.jsx'
import { Pane } from './Pane.jsx'
import { LoadingCards, PgCard } from './PgCard.jsx'

const lastPg = stored('amanat.chosen', null, 'sessionStorage')

// Why no PG stands in the row, in the place of the name, and the one step that helps.
function Instead({ title, text, role, children }) {
  return <div className="instead" role={role}><div><h2>{title}</h2><p>{text}</p></div><div className="first-act">{children}</div></div>
}

// Shapes in the places of the name, the facts and the button.
const Coming = () => (
  <Shapes first={ON_SKY} className="coming">
    <div className="first-name"><b className="sk" /></div>
    <div className="facts"><b className="sk" /><b className="sk" /></div>
    <div className="first-act"><b className="sk" /></div>
  </Shapes>
)

// What the colours of the lights mean, and where the numbers come from.
const KINDS = [['onTime', 1], ['late', 1], ['part', 0.5], ['none', 0]]
const Key = () => {
  const { t } = useTranslation()
  return (
    <div className="lights-key">
      <ul>{KINDS.map(([kind, fill]) => <li key={kind}><Light size="step" kind={kind} fill={fill} />{t(`find.key.${kind}`)}</li>)}</ul>
      <Pane quiet arrow="next" to="/how">{t('pg.method')}</Pane>
    </div>
  )
}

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

// Find a PG on a computer: one sky with the PGs as light on the water, and a white list of all of them below it. See design/light/find-computer.
export default function FindWide(find) {
  const { pgs, skies, filters, filtered, sort, orders, ratings, total } = find
  const { loading, error, trying, retry, offline, savedAt, ways, onChange } = find
  const { t } = useTranslation()
  const picks = usePicks()
  const [ask, setAsk] = useState(null)
  const grid = useRef(null)
  const keep = useMovingCards(grid, pgs, !!ask)
  const change = (part) => { keep(); onChange(part) }
  const row = useMemo(() => byWalk(pgs), [pgs])
  const chosen = startOf(row, lastPg.use())

  const instead = () => {
    if (error) {
      const [title, text] = offline ? ['common.offline', 'common.offlineText'] : ['find.failed', error.status === 429 ? 'common.tooMany' : 'common.ourFault']
      return (
        <Instead role="alert" title={t(title)} text={`${t(text)} ${t('find.keptFilters')}`}>
          <Button busy={trying} onClick={retry}>{t('common.tryAgain')}</Button>
        </Instead>
      )
    }
    if (!filtered) return <Instead title={t('find.empty')} text={t('find.emptyText')}><Link className="btn" to="/pgs/new">{t('find.tell')}</Link></Instead>
    const [way] = ways
    return (
      <Instead title={t('find.none')} text={way?.why}>
        <button type="button" className="btn" onClick={() => change(way?.change ?? NO_FILTERS)}>{way?.action ?? t('find.clear')}</button>
      </Instead>
    )
  }
  return (
    <Page title={t('find.title')} className={loading ? 'min-h-svh' : ''}>
      <FirstScreen
        pgs={row} skies={skies} chosen={chosen} onChoose={(i) => lastPg.set(row[i].id)} value={filters} total={total} loading={loading} launch={!ratings} onOpen={setAsk}
        note={savedAt && <p className="saved" role="status">{savedWords(t, savedAt)}</p>}
      >
        {loading ? <Coming /> : instead()}
      </FirstScreen>

      {(loading || pgs.length > 0) && (
        // The bar of Compare belongs to this part, so that it never lies over the first screen, which has buttons of its own there.
        <div>
          <section className="list" aria-label={t('find.pgs')}>
            <div className="list-top">
              <h2 aria-live="polite">{loading ? <b className="sk m-0! h-7! w-32" /> : t(filtered ? 'find.pgs' : 'find.all', { count: total })}</h2>
              {!loading && <Pane arrow="down" aria-haspopup="dialog" aria-describedby="ask-sort" onClick={() => setAsk('sort')}>{t(`find.order.${sort}`)}</Pane>}
            </div>
            {pgs.some(hasLights) && <Key />}
            {loading ? <Shapes first={ON_SKY} label={t('find.loading')}><ul className="cards"><LoadingCards /></ul></Shapes>
              : <ul ref={grid} className="cards">{pgs.map((pg) => <PgCard key={pg.id} pg={pg} sky={skies.get(pg.id)} picked={picks.some((p) => p.id === pg.id)} />)}</ul>}
            {total > pgs.length && <p className="mt-10">{t('find.firstOnes', { shown: pgs.length, count: total })}</p>}
            <p className="missing">{t('find.missing')} <Pane quiet arrow="next" to="/pgs/new">{t('find.tell')}</Pane></p>
          </section>
          <CompareTray />
        </div>
      )}

      {/* What each choice of the sentence asks, for screen readers. */}
      <div hidden>{['q', 'who', 'area', 'max', 'sort'].map((key) => <span key={key} id={`ask-${key}`}>{t(`find.ask.${key}`)}</span>)}</div>
      <FilterSheet ask={ask === 'sort' ? null : ask} filters={filters} total={total} onChange={change} onClose={() => setAsk(null)} />
      <OrderSheet open={ask === 'sort'} sort={sort} orders={orders} total={total} onChange={change} onClose={() => setAsk(null)} />
    </Page>
  )
}
