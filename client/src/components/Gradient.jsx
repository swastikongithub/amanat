import { ShaderGradient, ShaderGradientCanvas } from '@shadergradient/react'

// Slow, soft patches of light. Only their brightness matters, see MovingSky.jsx.
export default function Gradient({ colours: [one, two, three], still }) {
  return (
    <ShaderGradientCanvas pixelDensity={1} fov={45} pointerEvents="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      <ShaderGradient
        control="props" type="waterPlane" shader="defaults" animate={still ? 'off' : 'on'} uTime={22} uSpeed={0.07}
        uStrength={2.6} uDensity={1.1} uFrequency={5.5} uAmplitude={0}
        color1={one} color2={two} color3={three} lightType="3d" brightness={1.25} reflection={0.1}
        grain="off" cAzimuthAngle={180} cPolarAngle={95} cDistance={2.6} cameraZoom={1}
        positionX={0} positionY={0} positionZ={0} rotationX={0} rotationY={10} rotationZ={50}
        enableTransition={false} toggleAxis={false} zoomOut={false}
      />
    </ShaderGradientCanvas>
  )
}
