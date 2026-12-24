import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { drawSky } from '../lib/light.js'
import { still } from '../lib/motion.js'
import { MovingSky } from './MovingSky.jsx'

// How sharp the screen is. It changes with the zoom, or on another screen.
export function useScale() {
  const [scale, setScale] = useState(window.devicePixelRatio)
  useEffect(() => {
    const look = () => setScale(window.devicePixelRatio)
    window.addEventListener('resize', look)
    return () => window.removeEventListener('resize', look)
  }, [])
  return scale
}

function Still({ sky, width, height, ground, middle, onShown }) {
  const box = useRef(null)
  const scale = useScale()
  useLayoutEffect(() => {
    const canvas = Object.assign(box.current, { width: Math.round(width * scale), height: Math.round(height * scale) })
    drawSky(canvas.getContext('2d'), { width, height, ground, middle, scale }, sky)
  }, [sky, width, height, ground, middle, scale])
  return <canvas ref={box} className="layer sky-still" onAnimationEnd={onShown} />
}

// The sky and the water of a first screen. All sizes are css pixels, `ground` is the waterline. A new sky opens over the
// last one, and can be replaced halfway. `moving` lets the light drift, on devices that can do it.
export function Sky({ sky, moving, ...size }) {
  const [skies, setSkies] = useState([{ sky, key: 0 }])
  const last = skies.at(-1)
  if (last.sky !== sky) setSkies([...(still() ? [] : skies), { sky, key: last.key + 1 }])
  const alone = (key) => setSkies((now) => now.filter((s) => s.key >= key))
  return (
    <div className="layer sky-box" aria-hidden="true">
      {skies.map((one) => <Still key={one.key} sky={one.sky} {...size} onShown={() => alone(one.key)} />)}
      {moving && <MovingSky sky={sky} ground={size.ground} />}
    </div>
  )
}
