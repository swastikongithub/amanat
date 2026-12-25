import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { play, seconds } from '../lib/motion.js'
import { useGrows } from '../lib/pressed.js'
import { glide, landing, resist, slide } from '../lib/row.js'
import { Glass } from './Lights.jsx'

const FAR = 8 // PGs on each side that can be in sight
const FAR_AWAY = 6 // PGs. Nobody travels past more of them than this: the row is simply there
const DRAG = 6 // px. Less is a tap
const FRESH = 80 // ms of the way of a finger that count for its speed

const mix = (from, to, part) => from + (to - from) * part

// The large glass of one PG. It grows into the page of that PG.
const Large = ({ id, place, ...glass }) => <Glass {...glass} place={place} style={{ top: -place.tall, ...useGrows('row', id) }} soon />

// The PGs on the waterline. The chosen one is large. Tap one, drag, swipe, or use the arrow keys.
// items: { id, panes, big, small, slot, name, note } where big and small are places from placeOf(). `row` comes from rowOf().
// A finger moves the row on the whole first screen, a mouse only on the row itself, so that text can still be selected.
// Only transform and opacity change while it moves. React hears only which PG is the nearest.
export function Horizon({ items, row, stage, sky, chosen, onChoose, label, say, still }) {
  const box = useRef(null)
  const shown = useRef(new Map())
  const at = useRef(chosen)
  const goal = useRef(chosen)
  const speed = useRef(0) // PGs in a second
  const pull = useRef(0) // px past the first or the last PG
  const stop = useRef(() => {})
  const [middle, setMiddle] = useState(chosen)
  // The light of the first PG rises. While the list loads there is none yet.
  const [first, setFirst] = useState()
  if (first === undefined && !still) setFirst(items[chosen]?.id)

  const draw = () => {
    for (const [i, el] of shown.current) {
      const x = row.x(i, at.current)
      const one = items[i]
      el.style.visibility = x === undefined || !one ? 'hidden' : ''
      if (x === undefined || !one) continue
      el.style.transform = `translateX(${x + pull.current}px)`
      const grown = Math.max(0, 1 - Math.abs(i - at.current))
      const [near, far, name] = el.children
      if (stage.phone) { near.style.opacity = mix(0.8, 1, grown); continue }
      // The large glass and the small one have the same size while one takes over from the other.
      const { big, small } = one
      const [wide, tall] = [mix(small.width, big.width, grown), mix(small.tall, big.tall, grown)]
      const over = near.firstChild ? Math.min(1, grown / 0.2) : 0
      near.style.transform = `scale(${wide / big.width}, ${tall / big.tall})`
      near.style.opacity = over
      near.style.visibility = over ? '' : 'hidden'
      far.style.transform = `scale(${wide / small.width}, ${tall / small.tall})`
      far.style.opacity = 0.9 * (1 - over)
      name.style.opacity = Math.max(0, 1 - grown / 0.3)
    }
  }
  const stand = (to) => {
    at.current = to
    draw()
    setMiddle(Math.floor(to))
  }
  const rest = () => { speed.current = 0; pull.current = 0; box.current?.classList.remove('moves') }
  const go = (to) => {
    stop.current()
    goal.current = to
    if (Math.abs(to - at.current) > FAR_AWAY) { rest(); stand(to); return }
    box.current.classList.add('moves')
    const way = glide(at.current, to, speed.current, seconds('settle'))
    const pulled = pull.current
    stop.current = play('settle', (part) => {
      const now = way(part)
      speed.current = now.speed
      pull.current = pulled * (1 - part) ** 3
      if (part === 1) rest()
      stand(now.at)
    })
  }

  // Other PGs or another size: the row stands where it belongs at once.
  useLayoutEffect(() => { stop.current(); goal.current = chosen; rest(); stand(chosen) }, [row])
  useLayoutEffect(() => { if (chosen !== goal.current) go(chosen) }, [chosen])
  useLayoutEffect(draw)
  useEffect(() => () => stop.current(), [])

  // The listeners stay, and always see the newest row.
  const now = useRef(null)
  useLayoutEffect(() => { now.current = { items, row, stage, onChoose, go, stand } })
  useEffect(() => {
    if (still) return
    const area = box.current.parentElement
    let finger = null
    const nearest = (x) => {
      const near = [...shown.current.keys()].map((i) => [i, Math.abs((now.current.row.x(i, at.current) ?? Infinity) - x)])
      return near.reduce((best, one) => (one[1] < best[1] ? one : best))[0]
    }
    // The PG that someone tapped: its glass, or its name in the water. Anywhere else, the row only comes to rest.
    const tapped = (x, y) => {
      const { stage: { ground }, items: all, row: { x: middleOf } } = now.current
      const [i, resting] = [nearest(x), Math.round(at.current)]
      const { big, small, slot } = all[i]
      const [wide, tall] = i === resting || !small ? [big.width, big.tall] : [slot, small.tall]
      return Math.abs(middleOf(i, at.current) - x) < wide / 2 + 12 && y > ground - tall - 12 && y < ground + 64 ? i : resting
    }
    const place = (e) => { const { left, top } = box.current.getBoundingClientRect(); return [e.clientX - left, e.clientY - top] }
    const choose = (i) => { goal.current = i; now.current.onChoose(i) }
    const down = (e) => {
      const onRow = box.current.contains(e.target)
      if (e.button || finger || (!onRow && (e.pointerType === 'mouse' || e.target.closest('input')))) return
      // A finger catches the row wherever it is.
      const caught = onRow || !e.target.closest('a, button')
      if (caught) { stop.current(); speed.current = 0 }
      finger = { id: e.pointerId, x: e.clientX, from: at.current, goal: goal.current, onRow, caught, trail: [] }
    }
    const move = (e) => {
      if (e.pointerId !== finger?.id) return
      if (finger.held === undefined) {
        if (Math.abs(e.clientX - finger.x) < DRAG) return
        stop.current()
        // It starts here, so that the first few pixels are not a jump.
        Object.assign(finger, { x: e.clientX, from: at.current, held: nearest(place(e)[0]) })
        area.setPointerCapture(e.pointerId)
        box.current.classList.add('moves')
        return
      }
      const { at: to, over } = slide(now.current.row, finger.held, finger.from, e.clientX - finger.x)
      pull.current = resist(over)
      finger.trail = [...finger.trail.filter((p) => e.timeStamp - p.time < FRESH), { time: e.timeStamp, at: to }]
      now.current.stand(to)
      if (Math.round(to) !== goal.current) choose(Math.round(to))
    }
    const up = (e) => {
      if (e.pointerId !== finger?.id) return
      const { held, trail, onRow, caught, goal: before } = finger
      finger = null
      if (held === undefined) {
        if (!caught) return
        const to = onRow && e.type === 'pointerup' ? tapped(...place(e)) : Math.round(at.current)
        if (to !== goal.current) choose(to)
        if (to !== at.current) now.current.go(to)
        return
      }
      const last = trail.at(-1)
      const start = trail.find((p) => e.timeStamp - p.time < FRESH)
      speed.current = start && last.time > start.time ? ((last.at - start.at) / (last.time - start.time)) * 1000 : 0
      const to = landing(at.current, speed.current, now.current.row.last, now.current.stage.phone ? before : undefined)
      if (to !== goal.current) choose(to)
      now.current.go(to)
    }
    const all = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up }
    for (const [name, run] of Object.entries(all)) area.addEventListener(name, run)
    return () => { for (const [name, run] of Object.entries(all)) area.removeEventListener(name, run) }
  }, [still])

  const inSight = (i) => [middle, Math.min(row.last, middle + 1)].some((k) => {
    const x = row.x(i, k)
    const half = (items[i].small ?? items[i].big).width / 2 + 80
    return x !== undefined && x > -half && x < stage.width + half
  })
  const around = Array.from({ length: 2 * FAR + 2 }, (_, n) => middle - FAR + n).filter((i) => items[i] && inSight(i))
  const large = items[chosen]?.big
  return (
    <div ref={box} className={still ? 'horizon still' : 'horizon'} style={{ height: stage.height }}>
      {around.map((i) => {
        const { id, big, small, name, note } = items[i]
        return (
          <div key={id} ref={(el) => { if (el) shown.current.set(i, el); return () => { if (shown.current.get(i) === el) shown.current.delete(i) } }} className="one-pg" aria-hidden="true">
            <div className="stands" style={{ top: stage.ground }}>
              {i >= middle - 1 && i <= middle + 2 && <Large id={id} panes={items[i].panes} sky={sky} place={big} rise={id === first ? 'find' : undefined} />}
            </div>
            <div className="stands" style={{ top: stage.ground }}>{small && <Glass panes={items[i].panes} sky={sky} place={small} style={{ top: -small.tall }} />}</div>
            {small && <p style={{ top: stage.words }}><b>{name}</b><span>{note}</span></p>}
          </div>
        )
      })}
      {!still && (
        <>
          {row.last > 0 && <input type="range" min={0} max={row.last} step={1} value={chosen} aria-label={label} aria-valuetext={say(chosen)} onChange={(e) => onChoose(Number(e.target.value))} />}
          <i style={{ left: row.x(chosen, chosen) - large.width / 2 - 8, top: stage.ground - large.tall - 8, width: large.width + 16, height: large.tall + 16 }} />
        </>
      )}
    </div>
  )
}
