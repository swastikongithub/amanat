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

// The sky and the lights of a card, behind its words. top: where the name ends. under: the height of the words in the water.
// first: it opens the list, so its light rises, once in a visit.
function useScene(box, top, under, panes, name) {
  const size = useSize(box)
  const scene = size?.width && top && under ? cardScene({ ...size, top, under }) : null
  const near = !panes || !scene ? 0 : nearGlow(scene.ground - scene.tall - top, scene.tall)
  return [scene, readable(SKIES[name], scene?.until ?? 0.2, Number(near.toFixed(1)))]
}
const Behind = ({ scene, first, style, ...picture }) => scene && (
  <div className="big-pic" style={style}><Lights size={first ? 'hero' : 'card'} rise={first ? 'find' : undefined} place={() => scene} className="layer" {...picture} /></div>
)

// One PG of the list on a phone: its own sky with its lights, the name above them, and two lines in the water. The whole card is one link.
// mixed: some PGs of the list show what students really paid, so that an advertised rent has to say what it is.
export const PhoneCard = memo(function PhoneCard({ pg, sky: name, mixed, first }) {
  const { t } = useTranslation()
  const [box, above, below] = [useRef(null), useRef(null), useRef(null)]
  const [top, under] = [useSize(above), useSize(below)]
  const panes = panesOf(pg.record)
  const [scene, sky] = useScene(box, top?.height, under?.height, panes, name)
  const [answer, about] = cardWords(t, pg, mixed)
  return (
    <li className="big-card">
      <Link ref={box} className="picture big-scene" style={{ color: sky.on }} to={`/pgs/${pg.id}`} state={{ sky: name, list: true }} {...grow('card', pg.id)}>
        <h2 ref={above}>{pg.name}</h2>
        <p ref={below} className="in-water"><b>{answer}</b> <span>{about}</span></p>
        {/* A picture of its own, so that it can grow without the words. */}
        <Behind scene={scene} sky={sky} panes={panes} first={first} label={hasLights(pg) ? t('record.bar', pg.record) : undefined} style={useGrows('card', pg.id)} />
      </Link>
    </li>
  )
})

// While the list loads: clear glass, and still shapes in the places of the words.
export function LoadingCard() {
  const box = useRef(null)
  const [scene, sky] = useScene(box, 52, 70, null, 'Dusk')
  return (
    <div className="big-cards">
      <div ref={box} className="big-scene on-sky" style={{ '--on': sky.on }}>
        <Shapes first={ON_SKY} className="big-coming"><b className="sk" /><b className="sk" /><b className="sk" /></Shapes>
        <Behind scene={scene} sky={sky} panes={null} />
      </div>
    </div>
  )
}
