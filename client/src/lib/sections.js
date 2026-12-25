import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { still } from './motion.js'

const READING = 200 // px from the top of the window: a section that has come up to here is the one being read

// The section that someone is reading. tops: [id, distance from the top of the window]. left: how much can still be scrolled.
// In the last part of the page the line moves down fast, because the last sections can never come up to the top.
export function readingOf(tops, { view, left }) {
  const line = Math.max(READING, view - 2 * left)
  return (tops.findLast(([, top]) => top <= line) ?? tops[0])[0]
}

// Scrolling is smooth only after a press on a name. The router does the scrolling, also on the way back.
const root = document.documentElement
const SOFT = 1000 // ms. No soft scroll takes longer
let began = -SOFT
export const scrollSoftly = () => {
  if (still()) return
  root.style.scrollBehavior = 'smooth'
  began = performance.now()
}

// Back can come in the middle of a soft scroll. The router puts the page in its place at once, but the browser still adds the last
// pixels of the scroll that it stopped. So the place is set once more, two frames later.
function useSteadyBack(key, how) {
  useLayoutEffect(() => {
    if (how !== 'POP' || performance.now() - began > SOFT) return
    let frame
    // After the layout effects of this change, the router's is one of them.
    queueMicrotask(() => {
      const place = window.scrollY
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => window.scrollTo(0, place)) })
    })
    return () => cancelAnimationFrame(frame)
  }, [key])
}

// Which section is being read, and whether the first one has gone. Moves the focus to a section that was asked for.
// ready: the page is complete, so that an address with #reviews finds its place.
export function useSections(ids, ready) {
  const { hash, key } = useLocation()
  const how = useNavigationType()
  const [now, setNow] = useState(ids[0])
  const [past, setPast] = useState(false)
  // The section that was pressed stays marked until someone scrolls by hand: the last ones cannot come up to the top.
  const asked = useRef(null)
  const look = useRef(() => {})
  useSteadyBack(key, how)

  useEffect(() => {
    look.current = () => {
      const tops = ids.map((id) => document.getElementById(id)).filter(Boolean).map((el) => [el.id, el.getBoundingClientRect().top])
      if (!tops.length) return
      setNow(asked.current ?? readingOf(tops, { view: window.innerHeight, left: root.scrollHeight - window.innerHeight - window.scrollY }))
      setPast(document.getElementById(ids[0]).getBoundingClientRect().bottom < 77)
    }
    const again = () => look.current()
    const byHand = () => { asked.current = null }
    again()
    window.addEventListener('scroll', again, { passive: true })
    window.addEventListener('resize', again)
    for (const name of ['wheel', 'touchmove', 'keydown']) window.addEventListener(name, byHand, { passive: true })
    return () => {
      window.removeEventListener('scroll', again)
      window.removeEventListener('resize', again)
      for (const name of ['wheel', 'touchmove', 'keydown']) window.removeEventListener(name, byHand)
    }
  }, [ids.join(), ready])

  useEffect(() => {
    root.style.scrollBehavior = ''
    asked.current = null
    const id = hash.slice(1)
    const section = ids.includes(id) && document.getElementById(id)
    // Back puts the page where it was. Only a page that was opened with this address still has to go there.
    if (!ready || !section || (how === 'POP' && window.scrollY)) { look.current(); return }
    if (how === 'POP') section.scrollIntoView()
    asked.current = id
    setNow(id)
    section.focus({ preventScroll: true })
  }, [key, ready])

  return { now, past }
}
