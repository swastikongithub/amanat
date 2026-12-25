import { memo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cardWords, hasLights } from '../lib/facts.js'
import { nearGlow, panesOf } from '../lib/light.js'
import { cardScene } from '../lib/phoneCard.js'
import { grow, useGrows } from '../lib/pressed.js'
import { SKIES, readable } from '../lib/skies.js'
import { Lights, useSize } from './Lights.jsx'
import { ON_SKY, Shapes } from './Loading.jsx'

// One PG of the list on a phone: its own sky with its lights, the name above them, and two lines in the water. The whole card is one link.
// mixed: some PGs of the list show what students really paid, so that an advertised rent has to say what it is.
// first: it opens the list, so its light rises, once in a visit.
export const PhoneCard = memo(function PhoneCard({ pg, sky: name, mixed, first }) {
  const { t } = useTranslation()
  const [above, below] = [useRef(null), useRef(null)]
  const [top, under] = [useSize(above), useSize(below)]
  const panes = panesOf(pg.record)
  const [answer, about] = cardWords(t, pg, mixed)
  return (
    <li className="big-card">
      <Scene name={name} panes={panes} top={top?.height} under={under?.height} label={hasLights(pg) ? t('record.bar', pg.record) : undefined} first={first} style={useGrows('card', pg.id)}>
        <h2 ref={above}><Link to={`/pgs/${pg.id}`} state={{ sky: name, list: true }} {...grow('card', pg.id)}>{pg.name}</Link></h2>
        <p ref={below} className="in-water"><b>{answer}</b><span>{about}</span></p>
      </Scene>
    </li>
  )
})

// The sky and the lights of a card. They are a picture of their own, so that they can grow without the words.
function Scene({ name, panes, top, under, label, first, style, children }) {
  const box = useRef(null)
  const size = useSize(box)
  const scene = size?.width && top && under ? cardScene({ ...size, top, under }) : null
  const near = !panes || !scene ? 0 : nearGlow(scene.ground - scene.tall - top, scene.tall)
  const sky = readable(SKIES[name], scene?.until ?? 0.2, Number(near.toFixed(1)))
  return (
    <div ref={box} className="big-scene" style={{ color: sky.on }}>
      {scene && <div className="big-pic" style={style}><Lights size={first ? 'hero' : 'card'} rise={first ? 'find' : undefined} sky={sky} panes={panes} place={() => scene} label={label} className="layer" /></div>}
      {children}
    </div>
  )
}

// While the list loads: clear glass, and still shapes in the places of the words.
export function LoadingCard() {
  return (
    <div className="big-card">
      <Scene name="Dusk" panes={null} top={52} under={70}>
        <Shapes first={ON_SKY} className="big-coming"><b className="sk" /><b className="sk" /><b className="sk" /></Shapes>
      </Scene>
    </div>
  )
}
