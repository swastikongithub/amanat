import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cardRoom, drawCard, drawGlow, drawPanes, drawReflection, drawSheet, fit, glowSize, nearGlow, reflectionSize } from '../lib/light.js'
import { climb, play } from '../lib/motion.js'
import { SKIES, TEXT_UNTIL, cssSky, readable, skyClass } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'
import { Sky, useScale } from './Sky.jsx'

// Small pictures wait for their turn, one for each frame, so that drawing never holds up the page.
const waiting = new Set()
function next() {
  const [draw] = waiting
  waiting.delete(draw)
  if (waiting.size) requestAnimationFrame(next)
  draw?.()
}
function inTurn(draw) {
  if (!waiting.size) requestAnimationFrame(next)
  waiting.add(draw)
  return () => waiting.delete(draw)
}

// The last pictures that were drawn, so that a list is there at once when someone comes back to it.
// Not more: on a phone each one takes 3 MB.
const kept = new Map()
const MOST_KEPT = 12
function keep(key, picture) {
  kept.delete(key)
  kept.set(key, picture)
  if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value)
}

// The size of an element in css pixels. Known before the first paint.
export function useSize(ref) {
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const measure = () => { const { clientWidth: width, clientHeight: height } = ref.current; setSize((now) => (now?.width === width && now.height === height ? now : { width, height })) }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [])
  return size
}

// place(width, height) says where the panes stand, see cardRoom().
function Card({ panes, sky: own, place = cardRoom, label, className = '', style }) {
  const box = useRef(null)
  const size = useSize(box)
  const scale = useScale()
  const sky = typeof own === 'string' ? SKIES[own] : own
  const room = size?.width && size.height ? place(size.width, size.height) : null
  const where = JSON.stringify(room)
  useLayoutEffect(() => {
    if (!room) return
    const target = box.current.firstChild
    const key = JSON.stringify([panes, sky, size, scale, room])
    const show = (picture) => { Object.assign(target, { width: picture.width, height: picture.height }).getContext('2d').drawImage(picture, 0, 0); keep(key, picture) }
    if (kept.has(key)) show(kept.get(key))
    let stop = () => {}
    // Drawn when it comes near the screen, and let go when it is far away, so that 300 PGs fit into the memory of a phone.
    const watch = new IntersectionObserver(([entry]) => {
      stop()
      if (!entry.isIntersecting) target.width = 0
      else if (kept.has(key)) show(kept.get(key))
      else stop = inTurn(() => { const picture = document.createElement('canvas'); drawCard(picture, { ...size, scale }, panes, sky, room); show(picture) })
    }, { rootMargin: '500px 0px' })
    watch.observe(box.current)
    return () => { watch.disconnect(); stop() }
  }, [panes, sky, size, scale, where])
  return <div ref={box} role={label && 'img'} aria-label={label} aria-hidden={!label || undefined} className={`lights ${className}`} style={{ background: cssSky(sky, room ? room.ground / size.height : 0.79), ...style }}><canvas className="layer" /></div>
}

// Pictures whose light has risen already in this visit.
const risen = new Set()

// The panes of one PG or one deposit, without a background: a layer of its own that can be moved and scaled by transform
// only, around the middle of its waterline. `place` comes from placeOf(). `sky` has to be readable().
// rise: a name for this picture. Its light rises once. When `panes` change later, the light goes on from where it is.
// pick: { value, onChange, label, text } makes single panes touchable and gives them to the arrow keys.
export function Glass({ panes, sky, place, label, rise, pick, lasts = 'slow', soon, className = '', style }) {
  const [air, water, glass] = [useRef(null), useRef(null), useRef(null)]
  const filled = useRef(null)
  const rising = useRef(false)
  const { scale, deep } = place

  useLayoutEffect(() => {
    const c = glass.current.getContext('2d')
    Object.assign(c.canvas, { width: Math.round(place.width * scale), height: Math.round(place.tall * scale) })
    const draw = (now) => {
      filled.current = now
      if (panes) {
        drawPanes(c, panes, now, place)
        drawGlow(air.current.getContext('2d'), panes, now, place, sky, deep)
      } else drawSheet(c, place)
      drawReflection(water.current.getContext('2d'), c.canvas, place, sky, deep)
    }
    const goal = panes?.map((p) => p.fill)
    const first = filled.current?.length !== goal?.length
    if (first) rising.current = !!rise && !risen.has(rise)
    const from = first ? goal?.map((v) => (rising.current ? 0 : v)) : filled.current
    if (!goal || goal.every((v, i) => v === from[i])) {
      rising.current = false
      if (soon || filled.current) return draw(goal)
      return inTurn(() => draw(goal))
    }
    draw(from)
    const path = climb(from, goal)
    return play(rising.current ? 'rise' : lasts, (part) => {
      if (rise) risen.add(rise)
      if (part === 1) rising.current = false
      draw(path(part))
    })
  }, [panes, sky, place, lasts])

  const [glow, mirror] = [glowSize(place), reflectionSize(place)]
  return (
    <div className={`glass ${className}`} style={{ left: place.left, top: place.top, width: place.width, height: place.tall, ...style }}>
      <div role={label && 'img'} aria-label={label} aria-hidden={!label || undefined}>
        {panes && <canvas ref={air} className="soft-light" style={glow} />}
        <canvas ref={water} className="soft-light" style={{ ...mirror, top: place.tall }} />
        <canvas ref={glass} className="layer" />
      </div>
      {pick && panes && <Panes pick={pick} place={place} />}
    </div>
  )
}

// One control for the whole row: a finger slides along it, a mouse points, the arrow keys go one by one.
function Panes({ pick, place }) {
  const { value, onChange, label, text } = pick
  const point = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const i = Math.floor(((e.clientX - box.left) / box.width) * place.count)
    if (i !== value) onChange(Math.max(0, Math.min(place.count - 1, i)))
  }
  const at = value ?? 0
  return (
    <div
      className="panes" onPointerDown={point} onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && point(e)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onChange(null)}
    >
      <input
        type="range" min={0} max={place.count - 1} step={1} value={at} aria-label={label} aria-valuetext={text(at)}
        onChange={(e) => onChange(Number(e.target.value))} onFocus={(e) => value ?? (e.target.matches(':focus-visible') && onChange(0))} onBlur={() => onChange(null)}
      />
      <i className={value == null ? 'one' : 'one on'} style={{ width: place.pane, transform: `translateX(${place.at(at)}px)` }} />
    </div>
  )
}

// Where the glass stands in a scene of this size. `room` is what the screen gives: left, width, ground, tall (css pixels).
export const placeOf = (panes, { height, ...room }, scale) => ({ ...fit(panes, room, scale), scale, deep: height - room.ground })

// The first screen: sky, water and one row of glass, as big as the element around it.
// place(width, height) gives { left, width, ground, tall }, and `until`, how far down the sky text stands (0 to 1).
// first: this sky starts the page, so the header lies on it.
// children(place) puts text where the panes are: place.ground, place.top, place.middle(i), place.on.
function Hero({ panes, sky, place: room, moving, first, className = '', children, ...glass }) {
  const box = useRef(null)
  const size = useSize(box)
  const scale = useScale()
  const { until = TEXT_UNTIL, ...where } = size?.width ? room(size.width, size.height) : {}
  const place = useMemo(() => size?.width && placeOf(panes, { ...where, height: size.height }, scale), [size, scale, panes, JSON.stringify(where)])
  // Text above the panes gets their light. Text beside them stands further away.
  const far = place && place.top - until * place.ground
  const near = !panes || !place ? 0 : far > 0 ? nearGlow(far, place.tall) : 0.1
  const shown = readable(typeof sky === 'string' ? SKIES[sky] : sky, until, Number(near.toFixed(2)))
  useTopSky(first && shown)
  return (
    <div ref={box} className={`lights ${skyClass(shown)} ${className}`} style={{ '--on': shown.on }}>
      {place && (
        <>
          <Sky sky={shown} {...size} ground={place.ground} middle={place.left + place.width / 2} moving={moving} />
          <Glass panes={panes} sky={shown} place={place} soon {...glass} />
          {children?.({ ...place, scene: size, on: shown.on })}
        </>
      )}
    </div>
  )
}

// The picture of a PG, or of a deposit. See design/light. `panes` comes from panesOf(record), `label` is one sentence for screen readers.
export function Lights({ size = 'card', panes, ...rest }) {
  // The same panes in a new list are nothing new, so nothing is drawn again.
  const same = useMemo(() => panes, [JSON.stringify(panes)])
  return size === 'hero' ? <Hero panes={same} {...rest} /> : <Card panes={same} {...rest} />
}
