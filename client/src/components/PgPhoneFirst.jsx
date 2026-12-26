import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { answerOf, hasLights } from '../lib/facts.js'
import { showDay } from '../lib/format.js'
import { MOST_PANES, nearGlow, panesOf } from '../lib/light.js'
import { textScale, useMeasured } from '../lib/measured.js'
import { quickFactsOf, sayPanes } from '../lib/pg.js'
import { phoneSceneOf } from '../lib/pgScene.js'
import { GLASS } from '../lib/pressed.js'
import { useMe } from '../lib/session.js'
import { SKIES, cssSky, readable, skyClass } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'
import { AddLight } from './AddLight.jsx'
import { Light } from './Light.jsx'
import { Glass, placeOf } from './Lights.jsx'
import { ON_SKY, Shapes } from './Loading.jsx'
import { Pane } from './Pane.jsx'
import { Back, ShareIcon } from './PgLinks.jsx'
import { RecordCounts } from './Record.jsx'
import { Sky, useScale } from './Sky.jsx'

// The part of the white sheet that is in view: the counts, or the facts and the link below them. px, from pg-phone and pg-phone-no-records.
const COUNTS = 136
const FACTS = 212
const CORNER = 28 // the sky goes on behind the round corners of the sheet

const sizes = (view, words) => ({ width: view.clientWidth, height: view.clientHeight, top: words.offsetHeight, side: parseFloat(getComputedStyle(words).paddingLeft) })

// The four counts, which are the key to the colours too. A pane that is touched tells its student in their place, so nothing moves.
function Counts({ record, panes, at, says }) {
  return (
    <div className="pg-key">
      <div className={says ? 'quietly' : undefined}><RecordCounts record={record} /></div>
      {says && <div className="pg-told" aria-hidden="true"><Light size="count" kind={panes[at].kind} fill={panes[at].fill} /><p><b>{says[0]}</b><span>{says[1]}</span></p></div>}
    </div>
  )
}

function Facts({ pg, coming }) {
  const { t } = useTranslation()
  const facts = quickFactsOf(t, pg)
  return (
    <ul className="pg-quick">
      {facts.map(([key, value, meaning]) => <li key={key}><b>{value}</b>{meaning ? <span>{meaning}</span> : <span className="sk" aria-hidden="true" />}</li>)}
      {/* What a list does not know has its place already. Where not even the type is known, hardly anything more will come. */}
      {coming && pg.type && Array.from({ length: 4 - facts.length }, (_, i) => <li key={i} aria-hidden="true"><span className="sk w-20" /><span className="sk w-28" /></li>)}
    </ul>
  )
}

// What stands on the white sheet first. Everything that is said about the lights is here, never on the sky.
function Sheet({ pg, coming, savedAt, panes, at, says, onDeposits }) {
  const { t } = useTranslation()
  const { record, operator } = pg
  const lights = hasLights(pg)
  const old = savedAt && t('pg.saved', { date: showDay(savedAt, { day: 'numeric', month: 'long' }) })
  const status = [old, pg.status !== 'confirmed' && t(`pg.${pg.status}`)].filter(Boolean).join(' ')
  const together = !lights && operator?.record?.cases ? operator.record : null
  const said = lights && [record.wait != null && `${t('pg.wait', { count: record.wait })}.`, record.cases > MOST_PANES && `${t('find.lightShare', { count: record.cases })}.`].filter(Boolean).join(' ')
  return (
    <>
      {status && <p className="pg-status">{status}</p>}
      {lights ? <Counts record={record} panes={panes} at={at} says={says} /> : <Facts pg={pg} coming={coming} />}
      {lights ? (
        <>
          {said && <p className="mt-7">{said}</p>}
          {coming ? <b className="sk mt-5 h-11! w-52" /> : <Pane className="mt-5" arrow="next" aria-haspopup="dialog" onClick={onDeposits}>{t(record.lines ? 'pg.seeDeposits' : 'pg.aboutRecord', { count: record.cases })}</Pane>}
        </>
      ) : (
        <>
          <p className="mt-5">{t(record?.tier === 'few' ? 'pg.few' : 'pg.noRecord')}</p>
          <p className="mt-4"><AddLight pg={pg} short /></p>
          {together && <p className="mt-5">{t('record.together', { name: operator.name, full: together.full, count: together.cases })} <Pane quiet arrow="next" to={`/owners/${operator.id}`}>{t('pg.theirPgs', { name: operator.name })}</Pane></p>}
        </>
      )}
    </>
  )
}

const Coming = () => (
  <Shapes first={ON_SKY}>
    <ul className="pg-quick">{[1, 2, 3, 4].map((n) => <li key={n}><span className="sk w-20" /><span className="sk w-28" /></li>)}</ul>
  </Shapes>
)

// One PG on a phone, see design/light/pg-phone: its sky with the name, the answer and one pane of light for each student, and nothing else.
// The white sheet lies over the water, and its first part is in view. The other properties are those of PgFirst.
export function PgPhoneFirst({ pg, coming, savedAt, sky: name, problem, arrives, drawn, onDeposits }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const [view, words] = [useRef(null), useRef(null)]
  const scale = useScale()
  const record = pg?.record
  const panes = useMemo(() => panesOf(record), [JSON.stringify(record)])
  const lights = !!panes
  const answer = pg && answerOf(t, pg)
  const larger = textScale()

  const seen = useMeasured([view, words], sizes, [pg?.name, answer, problem?.title, lights].join('|'))
  const measured = useMemo(() => {
    if (!seen) return null
    // While nothing is known yet, a site that shows records expects some.
    const first = (lights || (!pg && !problem && me?.ratings) ? COUNTS : FACTS) * larger
    return { ...phoneSceneOf({ ...seen, first, count: panes?.length ?? 0 }), panes, top: seen.top, screen: seen.width }
  }, [seen, panes, larger, !pg && me?.ratings])
  // While new words are being measured, the last scene stays.
  const last = useRef(null)
  useLayoutEffect(() => { if (measured) last.current = measured }, [measured])
  const scene = measured ?? last.current
  const height = scene && scene.sheet + CORNER
  const place = useMemo(() => scene && placeOf(scene.panes, { ...scene, height }, scale), [scene, scale])

  // How far down the sky words stand, and how much light of the panes reaches them.
  const until = scene ? Math.min(1, Math.ceil((scene.top / scene.ground) * 50) / 50) : 0.5
  const near = scene && lights ? Number(nearGlow(scene.ground - scene.tall - scene.top, scene.tall).toFixed(1)) : 0
  const sky = readable(SKIES[name], until, near)
  useTopSky(sky)

  const [at, setAt] = useState(null)
  const say = useMemo(() => sayPanes(t, record, panes), [t, record, panes])
  return (
    <section id="deposit" tabIndex={-1} className="pg-deposit" aria-label={t('pg.tab.deposit')} onPointerDown={(e) => at != null && !e.target.closest('.panes') && setAt(null)}>
      <div className={`pg-sky ${skyClass(sky)}`} style={{ '--on': sky.on, height: height ?? undefined, background: cssSky(sky, scene ? scene.ground / height : 0.87) }}>
        <div ref={view} className="pg-view" aria-hidden="true" />
        <Back />
        {pg && <ShareIcon name={pg.name} />}
        <div ref={words} className="pg-words">
          {pg ? <><h1 className="pg-called">{pg.name}</h1><h2 className="pg-says-it">{answer}</h2></>
            : problem ? <><p className="pg-called" aria-hidden="true">&nbsp;</p><h1 className="pg-says-it">{problem.title}</h1></>
              : <Shapes first={ON_SKY}><b className="sk pg-called" /><b className="sk pg-says-it" /></Shapes>}
        </div>
        {/* After the links and the words, so that the Tab key goes through them in the order in which they are seen. */}
        {place && drawn && scene.panes === panes && (
          <div className="layer" style={{ viewTransitionName: GLASS }}>
            <Sky sky={sky} width={scene.screen} height={height} ground={place.ground} middle={scene.screen / 2} />
            <Glass
              key={lights ? 'panes' : 'sheet'} panes={panes} sky={sky} place={place} soon rise={arrives ? undefined : `pg-${pg?.id}`} className={pg || problem ? '' : 'opacity-70'}
              label={lights ? t('record.bar', record) : undefined} pick={say && { value: at, onChange: setAt, label: t('pg.students'), text: (i) => say(i).join('. ') }}
            />
          </div>
        )}
      </div>
      <div className="pg-sheet">
        {pg ? <Sheet pg={pg} coming={coming} savedAt={savedAt} panes={panes} at={at} says={say && at != null ? say(at) : null} onDeposits={onDeposits} />
          : problem ? <><p>{problem.text}</p><div className="mt-6">{problem.action}</div></> : <Coming />}
      </div>
    </section>
  )
}
