import { ShaderGradient, ShaderGradientCanvas } from '@shadergradient/react'
import { useEffect, useRef, useState } from 'react'
import { blend } from '../lib/skies.js'

// Values from design/moving-gradient.jsx. Brightness 1.25 makes the colours on screen match the colours in the file.
export default function Gradient({ colours, still }) {
  const [shown, setShown] = useState(colours)
  const last = useRef(colours)
  const goal = colours.join()

  // From one gradient to another in 0.7 seconds.
  useEffect(() => {
    const from = last.current
    const to = goal.split(',')
    if (from.join() === goal) return
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min((now - start) / 700, 1)
      last.current = from.map((c, i) => blend(c, to[i], 1 - (1 - t) ** 3))
      setShown(last.current)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [goal])

  return (
    <ShaderGradientCanvas pixelDensity={1} fov={45} pointerEvents="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      <ShaderGradient
        control="props" type="waterPlane" shader="defaults" animate={still ? 'off' : 'on'} uTime={22} uSpeed={0.14}
        uStrength={2.6} uDensity={1.1} uFrequency={5.5} uAmplitude={0}
        color1={shown[0]} color2={shown[1]} color3={shown[2]} lightType="3d" brightness={1.25} reflection={0.1}
        grain="off" cAzimuthAngle={180} cPolarAngle={95} cDistance={2.6} cameraZoom={1}
        positionX={0} positionY={0} positionZ={0} rotationX={0} rotationY={10} rotationZ={50}
        enableTransition={false} toggleAxis={false} zoomOut={false}
      />
    </ShaderGradientCanvas>
  )
}
