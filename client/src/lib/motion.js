import { useEffect, useState } from 'react'

// Every length and the one ease of the site. CSS has the short ones too, in tokens.css: --fast, --mid, --slow and --ease.
export const SECONDS = {
  fast: 0.15, // a press, a touched pane
  mid: 0.25, // sheets, menus, small changes
  filter: 0.3, // cards move to their new places
  settle: 0.35, // the row comes to rest on one PG
  slow: 0.45, // opening a PG, one more pane fills
  rise: 0.7, // the light rises, once for each picture
  back: 1.2, // the money came back
}

// Reduced motion is decided here, and nowhere else: every length is 0, so everything is simply there.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const still = () => reduced.matches
export const seconds = (name) => (still() ? 0 : SECONDS[name])

// cubic-bezier(.2, 0, 0, 1): starts at once, and slows down for a long time.
export function calm(x) {
  if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1
  let [low, high] = [0, 1]
  for (let i = 0; i < 16; i++) {
    const t = (low + high) / 2
    if (0.6 * t * (1 - t) ** 2 + t ** 3 < x) low = t
    else high = t
  }
  return low * low * (3 - 2 * low)
}

// Calls draw(0 to 1) on every frame. Gives a function that stops it where it is.
// Not GSAP: this runs with the first picture, and GSAP only arrives when the page can be used.
export function play(name, draw) {
  const long = seconds(name) * 1000
  if (!long) { draw(1); return () => {} }
  let [gone, last] = [0, 0]
  let frame = requestAnimationFrame(function step(now) {
    // A busy page makes long frames. They count as short ones, so that the light never jumps.
    gone += last ? Math.min(now - last, 34) : 0
    last = now
    const part = Math.min(gone / long, 1)
    if (part < 1) frame = requestAnimationFrame(step)
    draw(part)
  })
  return () => cancelAnimationFrame(frame)
}

// Tells whether this device draws 40 frames in time. After the fifth late one it does not.
export function keepsUp(tell) {
  let [last, frames, late] = [0, 0, 0]
  let frame = requestAnimationFrame(function look(now) {
    if (last && now - last > 24) late++
    last = now
    if (late > 4) return tell(false)
    if (++frames > 40) return tell(true)
    frame = requestAnimationFrame(look)
  })
  return () => cancelAnimationFrame(frame)
}

// The light climbs from the waterline, pane by pane. `from` is where it stands now, so it can be sent somewhere else halfway.
const ONE_BY_ONE = 0.4
export function climb(from, to) {
  const moving = to.map((_, i) => i).filter((i) => from[i] !== to[i])
  return (part) => to.map((end, i) => {
    const turn = moving.indexOf(i)
    if (turn < 0) return end
    const wait = moving.length > 1 ? (ONE_BY_ONE * turn) / (moving.length - 1) : 0
    return from[i] + (end - from[i]) * calm((part - wait) / (1 - ONE_BY_ONE))
  })
}

// Runs something when the page has loaded and has nothing better to do. Gives a function that calls it off.
export function whenIdle(run) {
  const { requestIdleCallback: idle = (f) => setTimeout(f, 200), cancelIdleCallback: cancel = clearTimeout } = window
  let waiting
  const wait = () => { waiting = idle(run, { timeout: 2000 }) }
  if (document.readyState === 'complete') wait()
  else window.addEventListener('load', wait, { once: true })
  return () => { window.removeEventListener('load', wait); if (waiting) cancel(waiting) }
}

// GSAP with Flip, Draggable and Inertia, registered once. Its ease is "calm", and with reduced motion every tween is over at once.
let loading
export const loadGsap = () => (loading ??= Promise.all([import('gsap'), import('gsap/Flip'), import('gsap/Draggable'), import('gsap/InertiaPlugin')])
  .then(([{ gsap }, { Flip }, { Draggable }, { InertiaPlugin }]) => {
    gsap.registerPlugin(Flip, Draggable, InertiaPlugin)
    gsap.registerEase('calm', calm)
    gsap.defaults({ ease: 'calm', duration: SECONDS.mid })
    const follow = () => gsap.globalTimeline.timeScale(still() ? 1000 : 1)
    follow()
    reduced.addEventListener('change', follow)
    return { gsap, Flip, Draggable }
  })
  .catch((err) => { loading = undefined; throw err }))

// null until GSAP is there, after the page can be used. Without it, things change at once. Clean up with gsap.context().
export function useGsap() {
  const [tools, setTools] = useState(null)
  useEffect(() => {
    let gone = false
    const stop = whenIdle(() => loadGsap().then((t) => gone || setTools(t), () => {}))
    return () => { gone = true; stop() }
  }, [])
  return tools
}
