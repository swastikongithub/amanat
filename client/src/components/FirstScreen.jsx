import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { answerOf, countsOf, factsOf, hasLights, sentenceOf, statusOf } from '../lib/facts.js'
import { MOST_PANES, nearGlow, panesOf } from '../lib/light.js'
import { usePicks } from '../lib/picks.js'
import { usePhone } from '../lib/phone.js'
import { rowOf, stageOf } from '../lib/row.js'
import { SKIES, readable } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'
import { usePicker } from './CompareTray.jsx'
import { Horizon } from './Horizon.jsx'
import { Icon } from './Icon.jsx'
import { placeOf, useSize } from './Lights.jsx'
import { Sky, useScale } from './Sky.jsx'

const LETTER = 0.49 // rem, the mean letter of a note. Good enough to keep two names apart
const WIDEST_NAME = 15.6 // rem, as in app.css. A longer name goes on in the next line
const slotOf = (small, rem, ...words) => Math.max(small.width, ...words.map((w) => Math.min(WIDEST_NAME, w.length * LETTER) * rem))

const NOBODY = [null] // no PG to show: one clear sheet of glass
const COMING = Array(9).fill(null) // while the list loads: clear glass in the places of the PGs

// Where the glass of every PG stands, small and large.
function useRow(pgs, stage) {
  const { t } = useTranslation()
  const scale = useScale()
  return useMemo(() => {
    if (!stage) return null
    const { ground, height } = stage
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const place = (panes, size) => ({ ...placeOf(panes, { ...size, left: -size.room / 2, width: size.room, ground, height }, scale), mirror: stage.phone ? 0.45 : 1 })
    const items = pgs.map((pg, i) => {
      const panes = pg ? panesOf(pg.record) : null
      const [big, small] = [place(panes, stage.big), stage.small && place(panes, stage.small)]
      const name = pg?.name ?? ''
      const walk = pg && (pg.walkMinutes != null ? t('find.min', { count: pg.walkMinutes }) : t('find.noWalk'))
      const note = pg?.record?.tier === 'none' ? t('find.noRecords') : walk ?? ''
      return { id: pg?.id ?? i, panes, big, small, name, note, slot: small ? slotOf(small, rem, name, note) : big.width }
    })
    return { items, row: rowOf(items.map(({ big, slot }) => ({ wide: big.width, slot })), stage) }
  }, [pgs, stage, scale, t])
}

// The sentence that is the filter: "12 PGs for anyone in both areas at any cost". Each choice opens a small sheet.
function Say({ value, total, loading, onOpen }) {
  const { t } = useTranslation()
  const { q, area, who, max } = value
  const words = {
    q: t('find.typed', { name: q }),
    who: t(`find.whoSay.${who || 'any'}`),
    area: area || t('find.areaSay'),
    cost: max ? `₹${Number(max).toLocaleString('en-IN')}` : t('find.costSay'),
  }
  const sentence = t(q ? (max ? 'find.sayNamedMax' : 'find.sayNamed') : max ? 'find.sayMax' : 'find.say')
  const count = total === undefined ? <>{loading && <i className="invisible not-italic" aria-hidden="true">00 </i>}{t('find.pgs')}</> : t('find.pgs', { count: total })
  return (
    <h1 className="say">
      {sentence.split('|').map((part, i) => {
        if (part === 'n') return <b key={i}>{count}</b>
        if (!words[part]) return <span key={i}>{part}</span>
        const key = part === 'cost' ? 'max' : part
        return <button key={i} type="button" aria-haspopup="dialog" aria-describedby={`ask-${key}`} onClick={() => onOpen(key)}><u>{words[part]}</u><Icon name="down" /></button>
      })}
    </h1>
  )
}

// The name of the PG, as large as its place allows. A long one gets smaller and takes two lines. It is never cut.
const SMALLEST = 22
function Name({ children: name }) {
  const box = useRef(null)
  const size = useSize(box)
  useLayoutEffect(() => {
    if (!size?.width) return
    const title = box.current.firstChild
    // Its place is one large line high. Two smaller lines have to fit into the same height, so that nothing else moves.
    const room = parseFloat(getComputedStyle(box.current).minHeight)
    const set = (px, lines) => Object.assign(title.style, { fontSize: px && `${px}px`, lineHeight: px && (lines ? 1.06 : `${room}px`), whiteSpace: lines ? 'normal' : 'nowrap' })
    set('', false)
    const full = parseFloat(getComputedStyle(title).fontSize)
    const one = (full * size.width) / title.scrollWidth
    if (one >= full) return
    if (one > full * 0.6) { set(Math.floor(one * 0.99), false); return }
    let [fits, tooLarge] = [SMALLEST, full * 0.6]
    while (tooLarge - fits > 0.5) {
      const px = (fits + tooLarge) / 2
      set(px, true)
      if (title.offsetHeight <= room && title.scrollWidth <= size.width) fits = px
      else tooLarge = px
    }
    set(fits, true)
  }, [name, size?.width])
  return <div ref={box} className="first-name"><h2 className="text-name">{name}</h2></div>
}

function Arrows({ stage, chosen, last, onChoose, className }) {
  const { t } = useTranslation()
  const arrow = (key, icon, to, left) => {
    const none = to < 0 || to > last
    return <button type="button" className="round" style={left === undefined ? undefined : { left, top: stage.arrows.top }} aria-label={t(`find.${key}`)} aria-disabled={none || undefined} onClick={() => none || onChoose(to)}><Icon name={icon} /></button>
  }
  return <div className={className}>{arrow('before', 'back', chosen - 1, stage?.arrows?.back)}{arrow('next', 'next', chosen + 1, stage?.arrows?.next)}</div>
}

// The way to give a PG its first record, or one more.
function AddLight({ pg }) {
  const { t } = useTranslation()
  return <Link className="add-light" to={`/me/start?pg=${pg.id}`}>{t(pg.record?.tier === 'few' ? 'find.addLight' : 'find.firstLight')}</Link>
}

// What the glass means, or that there is no record yet. Once the site shows ratings, a phone leaves the gate out: it stands on the PG's page.
function Meaning({ pg, counts, link, className, style }) {
  const { t } = useTranslation()
  const lights = hasLights(pg)
  const what = lights ? (pg.record.cases > MOST_PANES ? t('find.lightShare', { count: pg.record.cases }) : t('find.light')) : answerOf(t, pg)
  return (
    <div className={`meaning ${className}`} style={style}>
      <p>{[what, statusOf(t, pg)].filter(Boolean).join('. ')}</p>
      {lights && counts && <p className="font-normal">{countsOf(t, pg.record)}</p>}
      {!lights && link && <AddLight pg={pg} />}
    </div>
  )
}

function Compare({ pg }) {
  const { t } = useTranslation()
  const picks = usePicks()
  const pick = usePicker()
  const picked = picks.some((p) => p.id === pg.id)
  // Two or three are picked, so the next step is to see them.
  if (picked && picks.length > 1) return <Link className="btn2 first-pick" to="/compare">{t('find.comparePicked', { count: picks.length })}</Link>
  return <button type="button" className="btn2 first-pick" aria-pressed={picked} aria-label={t('find.compareLabel', { name: pg.name })} onClick={() => pick(pg, { first: true })}>{picked && <Icon name="check" />}{t('find.compare')}</button>
}

function ChosenPg({ pg, sky, launch, phone, children }) {
  const { t } = useTranslation()
  return (
    <>
      <Name>{pg.name}</Name>
      <div className={launch ? 'facts launch' : 'facts'}>
        {/* It takes the line that "9 of 12 got all of it back" has on the other PGs, so that the name and the arrows stay where they are. */}
        {phone && !launch && !hasLights(pg) && <p className="known answer"><AddLight pg={pg} /></p>}
        {factsOf(t, pg).map(([key, value, meaning]) => (
          <p key={key} className={`known ${key}`}>
            {phone && key === 'gate' ? t('find.gateAt', { time: value }) : phone && key === 'walk' ? <><b>{t('find.min', { count: pg.walkMinutes })}</b> <span>{t('find.onFoot')}</span></> : <><b>{value}</b> <span>{meaning}</span></>}
          </p>
        ))}
        {children}
      </div>
      <div className="first-act">
        <Link className="btn" to={`/pgs/${pg.id}`} state={{ sky }} aria-label={t('find.seeLabel', { name: pg.name })}>{t('find.see')}</Link>
        {phone && <Compare pg={pg} />}
      </div>
    </>
  )
}

// The first screen of Find a PG: one sky, the PGs as light on the water, and the one that is chosen. See design/light/find-*.
// pgs: in the order of the row. Without any, one clear sheet stands there, and `children` say why. skies: the sky of each PG, by id.
export function FirstScreen({ pgs, skies, chosen, onChoose, value, total, loading, launch, onOpen, note, children }) {
  const { t } = useTranslation()
  const [box, above, below] = [useRef(null), useRef(null), useRef(null)]
  const [size, top, under] = [useSize(box), useSize(above), useSize(below)]
  const phone = usePhone()
  const some = pgs.length > 0
  const list = some ? pgs : loading ? COMING : NOBODY
  const at = some ? chosen : loading ? 2 : 0
  const words = phone ? 10 : size?.height < 700 ? 84 : 96 // the room between the waterline and the words below
  const stage = useMemo(() => size?.width && top && under && stageOf({ ...size, top: top.height, under: under.height + words, sheets: launch }), [size, top?.height, under?.height, words, launch])
  const lined = useRow(list, stage || null)

  // The sentence stands above the panes and gets a little of their light.
  const until = stage ? Math.ceil((top.height / stage.ground) * 20) / 20 : 0.25
  const near = stage ? Number(nearGlow(Math.max(0, stage.ground - stage.big.tall - top.height), stage.big.tall).toFixed(1)) : 0
  const sky = readable(SKIES.Dusk, Math.min(0.6, until), near)
  useTopSky(sky)

  const pg = some ? pgs[chosen] : null
  // Said aloud after a finger or an arrow moved the row. The slider says it by itself.
  const [speaks, setSpeaks] = useState(false)
  const choose = (i) => { setSpeaks(document.activeElement?.type !== 'range'); onChoose(i) }
  const arrows = pgs.length > 1 && { chosen, last: pgs.length - 1, onChoose: choose, stage }
  return (
    <section ref={box} className="first on-sky" data-bar="white" style={{ color: sky.on }} aria-label={t('find.title')}>
      {stage && <Sky sky={sky} width={size.width} height={size.height} ground={stage.ground} middle={phone ? size.width * 0.46 : size.width * 0.528} />}
      <div ref={above} className="first-top"><Say value={value} total={total} loading={loading} onOpen={onOpen} />{note}</div>
      {lined && <Horizon {...lined} stage={stage} sky={sky} chosen={at} onChoose={choose} label={t('find.row')} say={(i) => sentenceOf(t, pgs[i])} still={!some} />}
      {arrows && !phone && stage && <Arrows {...arrows} className="beside" />}
      {pg && !phone && stage && <Meaning pg={pg} counts link className="under" style={{ left: stage.centre, top: stage.words }} />}
      <div ref={below} className={launch ? 'first-end in-water launch' : 'first-end in-water'}>
        {pg ? (
          <>
            {phone && <Meaning pg={pg} link={launch} className="over" />}
            <ChosenPg pg={pg} sky={skies.get(pg.id)} launch={launch} phone={phone}>{arrows && phone && <Arrows {...arrows} stage={null} className="arrows" />}</ChosenPg>
          </>
        ) : children}
      </div>
      <p className="sr-only" role="status">{speaks && pg && sentenceOf(t, pg)}</p>
    </section>
  )
}
