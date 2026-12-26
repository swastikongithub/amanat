import { useEffect, useLayoutEffect, useRef } from 'react'
import { createField, drawFlat, reveal } from '../lib/field.js'
import { END, KINDS_AT, LIGHT, SCENES, momentAt, onScreen, placesOf, seenAt, sharpness, stateAt, wants3D } from '../lib/home.js'
import { loadGsap, whenIdle } from '../lib/motion.js'

const ownOf = ({ record }) => (record?.cases ? [record.onTime, record.late, record.part, record.none] : null)
const sharp = (size) => sharpness(size, 1.2)
const LATE = 30 // ms: a frame that takes longer is late

// One still picture of the scene, for people who asked for less motion. It never changes with the scroll.
export function StillScene({ at, pgs, phone }) {
  const canvas = useRef(null)
  useLayoutEffect(() => {
    const field = createField({ places: placesOf(pgs.length), own: pgs.map(ownOf), phone })
    field.at = at
    field.now = stateAt(at, phone)
    field.lit.fill(0)
    const draw = () => { field.size = { width: canvas.current.clientWidth, height: canvas.current.clientHeight }; drawFlat(canvas.current.getContext('2d'), field, sharp(field.size)) }
    draw()
    const watch = new ResizeObserver(draw)
    watch.observe(canvas.current)
    return () => { watch.disconnect(); field.stop() }
  }, [at, pgs, phone])
  return <canvas ref={canvas} className="layer" aria-hidden="true" />
}

// The picture behind all the scenes. The flat one is there at once. The 3D one takes its place when it is ready, and leaves again if this device
// cannot keep up with it. `track` is the long element that is scrolled, `words` holds the scenes, `amount` lies on the student's glass, `name` under a PG, and `kinds` under the lights of the other students.
export function HomeStage({ track, words, amount, name, kinds, pgs, phone, onName, onMoment }) {
  const [flat, deep] = [useRef(null), useRef(null)]
  useEffect(() => {
    const own = pgs.map(ownOf)
    let [near, moment, shown, deepOne, gone, slow, late] = [-1, -1, 0, null, false, 0, 0]
    const scenes = [...words.current.children]

    const onStep = (field) => {
      const { at: scrolledTo, now, size } = field
      scenes.forEach((scene, i) => {
        const seen = seenAt(i, scrolledTo)
        scene.style.opacity = seen
        scene.classList.toggle('on', seen > 0.5)
      })
      const at = onScreen({ x: 0, z: 0 }, now, size)
      const seen = Math.min(1, Math.max(0, (scrolledTo - 1.75) / 0.25)) * Math.min(1, Math.max(0, (6.05 - scrolledTo) / 0.25))
      amount.current.style.opacity = seen
      if (seen) amount.current.style.transform = `translate(${at.left}px,${at.foot - LIGHT.tall * at.metre * 0.5}px) translate(-50%,-50%) scale(${(LIGHT.wide * at.metre) / 200})`
      // Where the light has passed the number, its letters are dark. The number is 44 high in a glass 200 wide.
      const share = ((now.fill - 0.5) * LIGHT.tall * 200) / LIGHT.wide / 44 + 0.5
      amount.current.lastChild.style.clipPath = `inset(${100 * (1 - Math.min(1, Math.max(0, share)))}% -20% 0)`
      const row = seenAt(5, scrolledTo)
      kinds.current.style.opacity = row
      if (row) KINDS_AT.forEach((x, i) => { const { left, foot } = onScreen({ x, z: 0 }, now, size); kinds.current.children[i].style.transform = `translate(${left}px,${foot + 14}px) translateX(-50%)` })
      if (momentAt(now.fill) !== moment) onMoment((moment = momentAt(now.fill)))
      if (field.near !== near) onName((near = field.near))
      const pg = near >= 0 && onScreen(field.places[near], now, size)
      const half = pg ? name.current.offsetWidth / 2 + 12 : 0
      if (pg) name.current.style.transform = `translate(${Math.max(half, Math.min(size.width - half, pg.left))}px,${Math.min(size.height - 40, pg.foot + 10)}px) translateX(-50%)`
    }
    const field = createField({ places: placesOf(pgs.length), own, phone, onStep })
    const box = track.current.firstElementChild
    const flatly = () => drawFlat(flat.current.getContext('2d'), field, phone ? 1 : sharp(field.size))
    const measure = () => { field.size = { width: box.clientWidth, height: box.clientHeight } }
    measure()
    field.draw = flatly
    const placed = () => { const { top, height } = track.current.getBoundingClientRect(); return Math.max(0, Math.min(1, -top / Math.max(1, height - field.size.height))) * END }
    field.at = placed()
    field.once()

    // Until GSAP is there the picture follows the scroll directly. Then it follows a little later, which takes the steps out of a mouse wheel.
    const scrolled = () => { field.at = placed(); field.wake() }
    window.addEventListener('scroll', scrolled, { passive: true })
    let context
    const stopWaiting = whenIdle(async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([loadGsap(), import('gsap/ScrollTrigger')])
      if (gone) return
      gsap.registerPlugin(ScrollTrigger)
      window.removeEventListener('scroll', scrolled)
      context = gsap.context(() => gsap.fromTo(field, { at: 0 }, { at: END, ease: 'none', immediateRender: false, scrollTrigger: { trigger: track.current, start: 'top top', end: 'bottom bottom', scrub: 0.5 }, onUpdate: () => field.wake() }))
    })

    let clear
    const back = () => {
      clearTimeout(clear)
      deepOne?.end()
      deepOne = null
      deep.current?.classList.remove('there')
      if (!gone) { field.draw = flatly; flatly() }
    }
    const stop3D = whenIdle(async () => {
      try {
        if (!(await wants3D()) || gone) return
        const { start } = await import('./HomeScene.jsx')
        if (gone) return
        const one = await start(deep.current, field, reveal, back)
        if (gone) return one.end()
        // A device that needs too long gets a less sharp picture. If that is not enough, it never sees the 3D one.
        while ((await one.takes()) > 22) if (gone || !one.easier()) return one.end()
        if (gone) return one.end()
        deepOne = one
        // Frames are counted while something moves. A device that is late again and again gets a less sharp picture, then the flat one.
        field.draw = () => {
          const now = performance.now(), took = now - shown
          shown = now
          one.draw()
          if (field.fresh) return
          if (took > LATE) late++
          if (late < 14 && ++slow < 60) return
          const bad = late >= 14
          slow = late = 0
          if (bad && !one.easier()) back()
        }
        one.draw()
        deep.current.classList.add('there')
        // The flat picture is hidden now, and gives its memory back.
        clear = setTimeout(() => { if (deepOne && flat.current) flat.current.width = flat.current.height = 0 }, 1000)
        field.wake()
      } catch { if (!gone) back() }
    })

    // The lamp goes for a walk until someone takes it, at most half a minute, and never where nobody sees it.
    const walk = setTimeout(() => { if (field.at < 0.2) { field.walks = 26; field.wake() } }, 1600)
    const point = (e) => {
      const { left, top } = box.getBoundingClientRect()
      clearTimeout(walk)
      field.walks = 0
      Object.assign(field.lamp, { toX: (e.clientX - left) / field.size.width, toY: (e.clientY - top) / field.size.height })
      field.wake()
    }
    const press = (e) => { if (e.target.closest('a,button,input,label')) return; point(e) }
    box.addEventListener('pointermove', point, { passive: true })
    box.addEventListener('pointerdown', press, { passive: true })
    // The Tab key reaches words of a scene that is not on the screen yet. Then the scroll goes there.
    const reach = (e) => {
      const i = [...words.current.children].findIndex((scene) => scene.contains(e.target))
      if (i < 0 || seenAt(i, placed()) > 0.5) return
      const { top, height } = track.current.getBoundingClientRect()
      window.scrollTo(0, window.scrollY + top + (SCENES[i] / END) * (height - field.size.height))
    }
    words.current.addEventListener('focusin', reach)
    const watch = new ResizeObserver(() => { measure(); if (deepOne) deepOne.resize(); field.wake() })
    watch.observe(box)
    const hide = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) field.walks = 0 })
    hide.observe(box)

    return () => {
      gone = true
      window.removeEventListener('scroll', scrolled)
      words.current?.removeEventListener('focusin', reach)
      box.removeEventListener('pointermove', point); box.removeEventListener('pointerdown', press)
      clearTimeout(walk); clearTimeout(clear); stopWaiting(); stop3D(); watch.disconnect(); hide.disconnect(); context?.revert(); field.stop(); deepOne?.end()
    }
  }, [pgs, phone])
  return (
    <>
      <canvas ref={flat} className="layer" aria-hidden="true" />
      <canvas key={`${pgs.length} ${phone}`} ref={deep} className="layer home-deep" aria-hidden="true" />
    </>
  )
}
export const TRACK = { height: `${(END + 1) * 100}svh` }
