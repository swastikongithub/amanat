import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { answerOf, hasLights, pageFactsOf, statusOf } from '../lib/facts.js'
import { inr, showDay } from '../lib/format.js'
import { MOST_PANES, groupsOf, nearGlow, panesOf } from '../lib/light.js'
import { useLow, useNarrow, usePhone } from '../lib/phone.js'
import { GLASS } from '../lib/pressed.js'
import { casesOf, roomOf, sceneOf, spread } from '../lib/pgScene.js'
import { SKIES, cssSky, readable } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'
import { AddLight } from './AddLight.jsx'
import { Glass, placeOf } from './Lights.jsx'
import { ON_SKY, Shapes } from './Loading.jsx'
import { PgNames } from './PgBar.jsx'
import { Sky, useScale } from './Sky.jsx'

const LONG_NAME = 24 // letters. A longer name is smaller, and is never cut

// One student in two short lines: what came back, and the year.
function sayCase(t, { kind, paid, back, days, year }) {
  const money = { paid: inr(paid), back: inr(back) }
  const what = kind === 'none' ? t('pg.case.none', money) : days == null ? t('pg.case.part', money) : days > 0 ? t('pg.case.all', { ...money, count: days }) : t('pg.case.atOnce', money)
  return [what, t('pg.case.left', { year })]
}

// What each pane says. With more students than panes, a pane stands for its whole kind.
function useSays(record, panes) {
  const { t } = useTranslation()
  return useMemo(() => {
    const cases = casesOf(record)
    if (!cases) return null
    if (record.cases <= MOST_PANES) return (i) => sayCase(t, cases[i])
    return (i) => [t(`pg.many.${panes[i].kind}`, { count: record[panes[i].kind], all: record.cases }), t('find.lightShare', { count: record.cases })]
  }, [record, panes, t])
}

// The number of each kind, under its panes. It reads the width of its words, so it does nothing while a pane is touched.
const Counts = memo(function Counts({ panes, place, phone, from, to }) {
  const { t } = useTranslation()
  const box = useRef(null)
  const groups = groupsOf(panes, place)
  useLayoutEffect(() => {
    const all = [...box.current.children]
    const left = spread(groups.map((g) => g.middle), all.map((el) => el.offsetWidth), from, to)
    all.forEach((el, i) => { el.style.left = `${left[i]}px` })
  })
  return (
    <div ref={box} className="pg-counts in-water" style={{ top: place.ground }}>
      {groups.map(({ kind, count }) => <p key={kind}><b>{count}</b> {t(`pg.${phone ? 'kindShort' : 'kind'}.${kind}`)}</p>)}
    </div>
  )
})

// The line above one pane. It goes to the other side of the pane where the window ends.
function OneCase({ says, x, top, to }) {
  const box = useRef(null)
  useLayoutEffect(() => { box.current.classList.toggle('left', x + 12 + box.current.offsetWidth > to) })
  return <p ref={box} className="pg-one" style={{ left: x, top }} aria-hidden="true"><b>{says[0]}</b><span>{says[1]}</span></p>
}

// The words under the answer. Beside the panes they are one text. Above them they are two lines, which the touched pane
// takes over: the first ones keep their place unseen, so that nothing below moves.
function Under({ pg, record, together, narrow, says, savedAt }) {
  const { t } = useTranslation()
  const old = savedAt && t('pg.saved', { date: showDay(savedAt, { day: 'numeric', month: 'long' }) })
  const status = [old, pg.status !== 'confirmed' && t(`pg.${pg.status}`)].filter(Boolean).join(' ')
  const all = together && t('record.together', { name: pg.operator.name, full: together.full, count: together.cases })
  if (!hasLights(pg)) {
    const why = t(record?.tier === 'few' ? 'pg.few' : 'pg.noRecord')
    if (!narrow) return <p className="pg-sub">{[status, why, all].filter(Boolean).join(' ')}</p>
    return <div className="pg-sub"><p>{status || all || why}</p><p className="pg-small"><AddLight pg={pg} /></p></div>
  }
  const wait = record.wait != null && t('pg.wait', { count: record.wait })
  const light = record.cases > MOST_PANES ? t('find.lightShare', { count: record.cases }) : t('find.light')
  if (!narrow) return <p className="pg-sub">{[status, wait && `${wait}.`, record.lines && record.cases <= MOST_PANES ? t('pg.light') : `${light}.`].filter(Boolean).join(' ')}</p>
  return (
    <div className="pg-sub">
      {status && <p>{status}</p>}
      <div className="pg-slot">
        <div className={says ? 'invisible' : undefined}><p>{wait || light}</p><p className="pg-small">{wait ? light : ' '}</p></div>
        {says && <div className="pg-says" aria-hidden="true"><p><b>{says[0]}</b></p><p className="pg-small">{says[1]}</p></div>}
      </div>
    </div>
  )
}

// The rating, and the way to everything behind the numbers.
function Rated({ record, says, narrow, onOpen, style }) {
  const { t } = useTranslation()
  const { rating, tier, cases } = record
  const early = tier === 'early'
  const press = (words, className) => <button type="button" className={className} aria-haspopup="dialog" onClick={onOpen}>{words}</button>
  if (narrow) return press(rating == null ? t('pg.aboutRecord') : t(early ? 'pg.ratedEarly' : 'pg.rated', { rating: rating.toFixed(1) }), 'add-light pg-rated')
  const more = rating == null ? t(says ? 'pg.aboutReply' : 'pg.aboutRecord') : t(says ? 'pg.seeReply' : 'record.see', { count: cases })
  return (
    <div className="pg-proof in-water" style={style}>
      <p>{rating == null ? t('record.noRating') : t(early ? 'record.early' : 'record.rating', { rating: rating.toFixed(1) })}</p>
      {press(more, 'add-light')}
    </div>
  )
}

// Shapes in the places of the name, the answer and the words under it.
const Coming = ({ ref, answer }) => (
  <div ref={ref} className="pg-top">
    <Shapes first={ON_SKY} className="coming-pg"><b className="sk" /><b className="sk" /><b ref={answer} className="sk pg-answer" /><b className="sk pg-sub" /></Shapes>
  </div>
)

// The size of the screen, and where the text ends and the facts begin. Measured in the same frame in which the content (key) changes,
// so that the glass is never painted at an old place. Until then it is null.
function useMeasured(box, above, below, key) {
  const [seen, setSeen] = useState(null)
  useLayoutEffect(() => {
    const parts = [box, above, below].map((ref) => ref.current)
    const look = () => setSeen((old) => {
      const now = { key, width: parts[0].clientWidth, height: parts[0].clientHeight, top: parts[1].offsetHeight, under: parts[2].offsetHeight }
      return old && Object.keys(now).every((name) => old[name] === now[name]) ? old : now
    })
    look()
    const watch = new ResizeObserver(look)
    parts.forEach((part) => watch.observe(part))
    return () => watch.disconnect()
  }, [key])
  return seen?.key === key && seen.width ? seen : null
}

// The first screen of one PG: its own sky, the answer, and one pane of light for each student. See design/light/pg-computer and pg-phone.
// coming: only a list has told about this PG, and the rest is on its way. savedAt: what we know is from a list of that day. links: back, share and compare. sections: { names, now, past }, at the right of a computer.
// problem: { title, text, action } when the PG could not load. arrives: its picture comes from a list, already lit.
// drawn: false until the words are painted. Then a gradient stands in for the sky, and the glass waits.
export function PgFirst({ pg, coming, savedAt, sky: name, start, links, sections, onRecord, problem, arrives, drawn }) {
  const { t } = useTranslation()
  const [box, above, below, title] = [useRef(null), useRef(null), useRef(null), useRef(null)]
  const [phone, narrow, low, scale] = [usePhone(), useNarrow(), useLow(), useScale()]
  const wide = !narrow
  const record = pg?.record
  const panes = useMemo(() => panesOf(record), [JSON.stringify(record)])
  const say = useSays(record, panes)
  const lights = !!panes
  const gate = narrow && !lights && pg?.gateCloses
  const larger = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
  const rooms = roomOf({ larger, low, wide, phone, under: lights || gate || !pg })

  const { names, now, past } = sections
  const seen = useMeasured(box, above, below, `${pg ? `${coming} ${savedAt} ${JSON.stringify(pg)}` : problem ? problem.title : ''} ${narrow} ${phone} ${low}`)
  const measured = useMemo(() => {
    if (!seen) return null
    const { width, height, top, under } = seen
    const nav = box.current.querySelector('.pg-names')
    const letter = parseFloat(getComputedStyle(title.current ?? above.current).fontSize)
    // The last line of the text, or the last name of a section.
    const end = Math.max(top - 6, wide && nav ? nav.offsetTop + names.length * nav.firstChild.offsetHeight - 12 : 0)
    return { panes, size: { width, height }, top, end, ...sceneOf({ width, height, top, under, side: parseFloat(getComputedStyle(above.current).paddingLeft), wide, letter, larger, count: panes?.length ?? 0, ...rooms }) }
  }, [seen, names.length])
  // While new content is being measured, the last scene stays. The glass waits if its panes are new.
  const last = useRef(null)
  useLayoutEffect(() => { if (measured) last.current = measured }, [measured])
  const scene = measured ?? last.current
  const size = scene?.size
  const place = useMemo(() => scene && placeOf(panes, { ...scene, height: size.height }, scale), [scene, panes, scale])
  const ready = scene?.panes === panes

  // How far down the sky text stands, and how much light of the panes reaches it. Beside the panes that is little.
  const until = scene ? Math.min(1, Math.ceil((scene.end / scene.ground) * 50) / 50) : 0.7
  const near = !lights || !scene ? 0 : wide ? 0.1 : Number(nearGlow(scene.ground - scene.tall - scene.top, scene.tall).toFixed(1))
  const sky = readable(SKIES[name], until, near)
  useTopSky(sky)

  const [at, setAt] = useState(null)
  const touched = say && at != null ? at : null
  // At first one pane shows what a touch will tell, as in the picture.
  const shown = touched ?? (say ? Math.floor((panes.filter((p) => p.kind === panes[0].kind).length - 1) * 0.67) : null)
  const together = record && !lights && pg.operator?.record?.cases ? pg.operator.record : null
  const facts = pg ? pageFactsOf(t, pg, { short: phone, gate: wide }) : []
  const status = pg && statusOf(t, pg)
  return (
    <section
      ref={box} id="deposit" tabIndex={-1} className={`pg-first on-sky ${lights ? '' : 'sheet-of-glass'}`} style={{ color: sky.on, gap: rooms.gap, background: cssSky(sky, scene ? scene.ground / size.height : 0.72) }} aria-label={t('pg.tab.deposit')}
      onPointerDown={(e) => at != null && !e.target.closest('.panes') && setAt(null)}
    >
      {place && drawn && <Sky sky={sky} {...size} ground={place.ground} middle={place.left + place.width / 2} />}
      {links}
      {pg || problem ? (
        <div ref={above} className="pg-top">
          {pg && (
            <div className="pg-who">
              <h1 className={pg.name.length > LONG_NAME ? 'pg-name long' : 'pg-name'}>{pg.name}</h1>
              <p className="pg-about">{t(`type.${pg.type}`)}, {pg.area}{status && <>. <b>{status}</b></>}</p>
              {narrow && lights && <Rated narrow record={record} onOpen={onRecord} />}
            </div>
          )}
          {problem ? <h1 ref={title} className="pg-answer">{problem.title}</h1> : <h2 ref={title} className="pg-answer">{answerOf(t, pg)}</h2>}
          {problem ? <p className="pg-sub">{problem.text}</p> : <Under pg={pg} record={record} together={together} narrow={narrow} savedAt={savedAt} says={touched == null ? null : say(touched)} />}
        </div>
      ) : <Coming ref={above} answer={title} />}
      {place && ready && drawn && (
        <Glass
          key={lights ? 'panes' : 'sheet'} panes={panes} sky={sky} place={place} soon rise={arrives ? undefined : `pg-${pg?.id}`} style={{ viewTransitionName: GLASS }} className={pg || problem ? '' : 'opacity-70'}
          label={lights ? t('record.bar', record) : undefined} pick={say && { value: at, onChange: setAt, label: t('pg.students'), text: (i) => say(i).join('. ') }}
        />
      )}
      {place && ready && wide && shown != null && <OneCase says={say(shown)} x={place.middle(shown)} top={place.top - 58 * larger} to={scene.to} />}
      {place && ready && lights && <Counts panes={panes} place={place} phone={phone} from={place.left - (wide ? 40 : 0)} to={wide ? place.left + place.width + 40 : scene.to} />}
      {place && wide && lights && <Rated record={record} says={pg.says} onOpen={onRecord} style={{ top: place.ground }} />}
      {place && wide && pg && !lights && <p className="pg-add in-water" style={{ left: place.left + place.width / 2, top: place.ground }}><AddLight pg={pg} /></p>}
      {place && gate && <p className="pg-gate in-water" style={{ top: place.ground }}>{t('find.gateAt', { time: gate })}</p>}
      {pg && <PgNames names={names} now={now} className="pg-names" inert={past} />}
      <div ref={below} className="pg-end in-water">
        {problem?.action}
        {pg && !problem && (
          <>
            <div className="pg-facts">
              {facts.map(([key, value, meaning]) => <p key={key} className={`known ${key}`}><b>{value}</b> <span>{meaning}</span></p>)}
              {coming && !pg.deposit && <p className="known deposit" aria-hidden="true"><b className="sk m-0! h-7! w-24" /></p>}
            </div>
            <Link className="btn wide-only" to={start}>{t('pg.movingIn')}</Link>
          </>
        )}
        {!pg && !problem && <Shapes first={ON_SKY} className="pg-facts">{[1, 2, 3].map((n) => <b key={n} className="sk m-0! h-11! w-22" />)}</Shapes>}
      </div>
    </section>
  )
}
