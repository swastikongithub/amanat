import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { SECONDS, useGsap } from '../lib/motion.js'
import { paneOf } from '../lib/signin.js'
import { SKIES, readable } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'
import { Glass, placeOf } from './Lights.jsx'
import { Sky, useScale } from './Sky.jsx'

// The words of every step end above this height of the sky (0 to 1), and a little light of the pane reaches them.
// The same for all steps, so that the sky does not change on the way.
const SKY = readable(SKIES.Dusk, 0.72)
const DAWN = readable(SKIES.Dawn, 0.72)
const ONE = [null]

// The pane and the waterline go from one step to the next as one thing. Only transforms change, and the next step can start
// halfway: everything goes on from where it is now. No gsap.context(): undoing the last glide first would lose that place.
function useGlide(place, step, scene, glass) {
  const gsap = useGsap()?.gsap
  const last = useRef(null)
  useLayoutEffect(() => {
    const before = last.current
    last.current = { place, step }
    if (!gsap || !before || before.step === step || before.place.ground === place.ground) return
    const now = (box, what) => Number(gsap.getProperty(box.current, what))
    const old = before.place
    const rest = { duration: SECONDS.slow, ease: 'calm', overwrite: true }
    const from = {
      x: old.middle(0) + now(glass, 'x') - place.middle(0),
      scaleX: (old.width * now(glass, 'scaleX')) / place.width,
      scaleY: (old.tall * now(glass, 'scaleY')) / place.tall,
    }
    gsap.fromTo(scene.current, { y: old.ground + now(scene, 'y') - place.ground }, { y: 0, ...rest })
    gsap.fromTo(glass.current, from, { x: 0, scaleX: 1, scaleY: 1, ...rest })
  }, [place])
  useEffect(() => () => gsap?.killTweensOf([scene.current, glass.current]), [gsap])
}

// The whole sky of the sign-in, with one large pane. `light` is how full it is, 0 to 1.
// room: { step, width, height, ground, column, phone }, all measured on the page.
// arrives: back from Google. The light fills for longer, and the sky does not drift: its code would arrive in the middle of it. dawn: the night is over. opens: the pane becomes a door, and its light fills the screen.
export function YourPane({ light, room, arrives, dawn, opens }) {
  const sky = dawn ? DAWN : SKY
  const scale = useScale()
  const [scene, glass] = [useRef(null), useRef(null)]
  const panes = useMemo(() => [{ kind: 'part', fill: light }], [light])
  const { width, height, ground, step } = room
  const place = useMemo(() => placeOf(ONE, { ...paneOf(room), height }, scale), [room, scale])
  useTopSky(sky)
  useGlide(place, step, scene, glass)
  const middle = place.middle(0)
  return (
    <div className="layer" style={{ background: sky.above[0][1] }} aria-hidden="true">
      <div ref={scene} className="layer">
        <Sky sky={sky} width={width} height={height} ground={place.ground} middle={middle} moving={!arrives} />
        <div ref={glass} className="layer" style={{ transformOrigin: `${middle}px ${place.ground}px` }}>
          <Glass panes={panes} sky={sky} place={place} rise={arrives ? undefined : 'signin'} lasts={arrives ? 'rise' : 'slow'} soon />
        </div>
      </div>
      {opens && <div className="door" style={{ '--door': `inset(${place.top}px ${width - place.left - place.width}px ${window.innerHeight - place.ground}px ${place.left}px round 3px)` }} />}
    </div>
  )
}
