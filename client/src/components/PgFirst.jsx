import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { answerOf, hasLights, pageFactsOf, statusOf } from '../lib/facts.js'
import { showDay } from '../lib/format.js'
import { MOST_PANES, groupsOf, nearGlow, panesOf } from '../lib/light.js'
import { textScale, useMeasured } from '../lib/measured.js'
import { sayPanes } from '../lib/pg.js'
import { useLow, useNarrow } from '../lib/phone.js'
import { GLASS } from '../lib/pressed.js'
import { roomOf, sceneOf, spread } from '../lib/pgScene.js'
import { SKIES, cssSky, readable, skyClass } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'
import { AddLight } from './AddLight.jsx'
import { Glass, placeOf } from './Lights.jsx'
import { ON_SKY, Shapes } from './Loading.jsx'
import { Pane } from './Pane.jsx'
import { PgNames } from './PgBar.jsx'
import { Sky, useScale } from './Sky.jsx'

const sizes = (box, above, below) => ({ width: box.clientWidth, height: box.clientHeight, top: above.offsetHeight, under: below.offsetHeight })
const LONG_NAME = 24 // letters. A longer name is smaller, and is never cut

// The number of students of each kind, under its panes. Many students share a pane, so the number comes from the record. It reads the width of its words, so it does nothing while a pane is touched.
const Counts = memo(function Counts({ record, panes, place, from, to }) {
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
      {groups.map(({ kind }) => <p key={kind}><b>{record[kind]}</b> {t(`pg.kind.${kind}`)}</p>)}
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
  const press = (words) => <Pane arrow="next" aria-haspopup="dialog" onClick={onOpen}>{words}</Pane>
  if (narrow) return <p className="mt-3">{press(rating == null ? t('pg.aboutRecord') : t(early ? 'pg.ratedEarly' : 'pg.rated', { rating: rating.toFixed(1) }))}</p>
  // Below 5 cases, and as long as only a list has told about this PG, there are no single deposits to see.
  const more = record.lines ? t(says ? 'pg.seeReply' : 'pg.seeDeposits', { count: cases }) : t(says ? 'pg.aboutReply' : 'pg.aboutRecord')
  return (
    <div className="pg-proof in-water" style={style}>
      <p>{rating == null ? t('record.noRating') : t(early ? 'record.early' : 'record.rating', { rating: rating.toFixed(1) })}</p>
      {press(more)}
    </div>
  )
}

// Shapes in the places of the name, the answer and the words under it.
const Coming = ({ ref, answer }) => (
  <div ref={ref} className="pg-top">
    <Shapes first={ON_SKY} className="coming-pg"><b className="sk" /><b className="sk" /><b ref={answer} className="sk pg-answer" /><b className="sk pg-sub" /></Shapes>
  </div>
)

// The first screen of one PG: its own sky, the answer, and one pane of light for each student. See design/light/pg-computer. A phone has PgPhoneFirst.
// coming: only a list has told about this PG, and the rest is on its way. savedAt: what we know is from a list of that day. links: back, share and compare. sections: { names, now, past }, at the right of a computer.
// problem: { title, text, action } when the PG could not load. arrives: its picture comes from a list, already lit.
// drawn: false until the words are painted. Then a gradient stands in for the sky, and the glass waits.
export function PgFirst({ pg, coming, savedAt, sky: name, start, links, sections, onRecord, problem, arrives, drawn }) {
  const { t } = useTranslation()
  const [box, above, below, title] = [useRef(null), useRef(null), useRef(null), useRef(null)]
  const [narrow, low, scale] = [useNarrow(), useLow(), useScale()]
  const wide = !narrow
  const record = pg?.record
  const panes = useMemo(() => panesOf(record), [JSON.stringify(record)])
  const say = useMemo(() => sayPanes(t, record, panes), [t, record, panes])
  const lights = !!panes
  const gate = narrow && !lights && pg?.gateCloses
  const larger = textScale()
  const rooms = roomOf({ larger, low, wide, under: lights || gate || !pg })

  const { names, now, past } = sections
  const seen = useMeasured([box, above, below], sizes, `${pg ? `${coming} ${savedAt} ${JSON.stringify(pg)}` : problem ? problem.title : ''} ${narrow} ${low}`)
  const measured = useMemo(() => {
    if (!seen) return null
    const { width, height, top, under } = seen
    const nav = box.current.querySelector('.pg-names')
    const letter = parseFloat(getComputedStyle(title.current ?? above.current).fontSize)
    // The last line of the text, or the last name of a section.
    const end = Math.max(top - 6, wide && nav ? nav.offsetTop + names.length * nav.firstChild.offsetHeight - 12 : 0)
    return { panes, size: { width, height }, top, end, ...sceneOf({ width, height, top, under, side: parseFloat(getComputedStyle(above.current).paddingLeft), wide, letter, larger, count: panes?.length ?? 0, ...rooms }) }
  }, [seen, names.length])
  // While new content is being measured, the last scene stays, with its own panes: a browser ends the movement from the list
  // as soon as the glass leaves the page. It is never the scene of another PG, because each PG is a page of its own, see Pg.jsx.
  const last = useRef(null)
  useLayoutEffect(() => { if (measured) last.current = measured }, [measured])
  const scene = measured ?? last.current
  const size = scene?.size
  const place = useMemo(() => scene && placeOf(scene.panes, { ...scene, height: size.height }, scale), [scene, scale])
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
  const facts = pg ? pageFactsOf(t, pg, { gate: wide }) : []
  const status = pg && statusOf(t, pg)
  return (
    <section
      ref={box} id="deposit" tabIndex={-1} className={`pg-first ${skyClass(sky)} ${lights ? '' : 'sheet-of-glass'}`} style={{ '--on': sky.on, gap: rooms.gap, background: cssSky(sky, scene ? scene.ground / size.height : 0.72) }} aria-label={t('pg.tab.deposit')}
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
      {place && drawn && (
        <Glass
          key={scene.panes ? 'panes' : 'sheet'} panes={scene.panes} sky={sky} place={place} soon rise={arrives ? undefined : `pg-${pg?.id}`} style={{ viewTransitionName: GLASS }} className={pg || problem ? '' : 'opacity-70'}
          label={lights ? t('record.bar', record) : undefined} pick={say && { value: at, onChange: setAt, label: t('pg.students'), text: (i) => say(i).join('. ') }}
        />
      )}
      {place && ready && wide && shown != null && <OneCase says={say(shown)} x={place.middle(shown)} top={place.top - 58 * larger} to={scene.to} />}
      {place && ready && lights && <Counts record={record} panes={panes} place={place} from={place.left - (wide ? 40 : 0)} to={wide ? place.left + place.width + 40 : scene.to} />}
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
            <Link className="btn" to={start}>{t('pg.movingIn')}</Link>
          </>
        )}
        {!pg && !problem && <Shapes first={ON_SKY} className="pg-facts">{[1, 2, 3].map((n) => <b key={n} className="sk m-0! h-11! w-22" />)}</Shapes>}
      </div>
    </section>
  )
}
