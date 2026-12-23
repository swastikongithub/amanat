import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import { readable } from '../lib/skies.js'

const Gradient = lazy(() => import('./Gradient.jsx'))

// If the graphics card says no, the still background underneath is all people see.
class Quiet extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

const wanted = () => window.innerWidth >= 760
  && !matchMedia('(prefers-reduced-motion: reduce)').matches
  && !navigator.connection?.saveData
  && !!document.createElement('canvas').getContext('webgl2')

// The background of My deposit. The CSS gradient is always there. On a computer, a moving one fades in
// over it, but only once the page can be used, and it rests while it is out of sight.
export function MovingSky({ colours }) {
  const box = useRef(null)
  const [ready, setReady] = useState(false)
  const [seen, setSeen] = useState(true)
  useEffect(() => {
    if (!wanted()) return
    const wait = setTimeout(() => setReady(true), 600)
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting))
    watch.observe(box.current)
    return () => { clearTimeout(wait); watch.disconnect() }
  }, [])
  return (
    <div ref={box} className="sky" aria-hidden="true">
      {ready && <div className="field"><Quiet><Suspense fallback={null}><Gradient colours={readable(colours).colours} still={!seen} /></Suspense></Quiet></div>}
    </div>
  )
}
