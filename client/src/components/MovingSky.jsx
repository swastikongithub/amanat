import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import { keepsUp, still, whenIdle } from '../lib/motion.js'
import { blend } from '../lib/skies.js'

const Gradient = lazy(() => import('./Gradient.jsx'))

// If the graphics card says no, the still sky underneath is all people see.
class Quiet extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

const wanted = () => window.innerWidth >= 760 && !still() && !navigator.connection?.saveData && !!document.createElement('canvas').getContext('webgl2')

// Light that drifts over the still sky, very slowly. It can only darken a sky with white text, and only lighten a sky with
// dark text, so that text never gets harder to read. It ends above the waterline, so the horizon never moves.
export function MovingSky({ sky, ground }) {
  const box = useRef(null)
  const [ready, setReady] = useState(false)
  const [seen, setSeen] = useState(true)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!wanted()) return
    const stop = whenIdle(() => setReady(true))
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting))
    watch.observe(box.current)
    return () => { stop(); watch.disconnect() }
  }, [])
  const dark = sky.on === '#FFFFFF'
  const colours = dark ? ['#FFFFFF', blend('#FFFFFF', sky.above[0][1], 0.35), '#FFFFFF'] : ['#000000', blend('#000000', sky.above.at(-1)[1], 0.3), '#000000']
  return (
    <div ref={box} className={shown ? 'drift on' : ready ? 'drift trying' : 'drift'} style={{ height: ground, mixBlendMode: dark ? 'multiply' : 'screen' }} aria-hidden="true">
      {ready && <div className="field"><Quiet><Suspense fallback={null}><Gradient colours={colours} still={!seen} />{seen && !shown && <Smooth tell={(good) => (good ? setShown(true) : setReady(false))} />}</Suspense></Quiet></div>}
    </div>
  )
}

// Counts frames once the gradient beside it is there, with the light on the screen but too faint to see.
function Smooth({ tell }) {
  useEffect(() => { let stop = () => {}; const wait = setTimeout(() => { stop = keepsUp(tell) }, 500); return () => { clearTimeout(wait); stop() } }, [])
  return null
}
