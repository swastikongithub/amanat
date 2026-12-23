import React from 'react'
import { createRoot } from 'react-dom/client'
import { ShaderGradientCanvas, ShaderGradient } from '@shadergradient/react'
// One living colour field, driven only by three colours and a pace.
window.AmanatField = {
  mount(el, first) {
    const root = createRoot(el)
    const draw = (o) => root.render(
      <ShaderGradientCanvas pixelDensity={1} fov={45} pointerEvents="none" preserveDrawingBuffer={!!o.keep} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <ShaderGradient control="props" type="waterPlane" shader="defaults" animate={o.still ? 'off' : 'on'} uTime={o.t ?? 8} uSpeed={o.speed ?? 0.08}
          uStrength={o.strength ?? 2.4} uDensity={1.1} uFrequency={5.5} uAmplitude={0}
          color1={o.c[0]} color2={o.c[1]} color3={o.c[2]} lightType="3d" brightness={o.b ?? 1.15} reflection={0.1}
          grain={o.grain ?? 'on'} grainBlending={0.25} cAzimuthAngle={180} cPolarAngle={o.polar ?? 95} cDistance={o.dist ?? 2.6} cameraZoom={1}
          positionX={0} positionY={0} positionZ={0} rotationX={0} rotationY={10} rotationZ={o.rz ?? 50} enableTransition={false} toggleAxis={false} zoomOut={false} />
      </ShaderGradientCanvas>)
    draw(first)
    return { set: draw, stop: () => root.unmount() }
  }
}
