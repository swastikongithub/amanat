import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { depositSceneOf } from '../lib/depositScene.js'
import { nearGlow } from '../lib/light.js'
import { useMeasured } from '../lib/measured.js'
import { useNarrow, usePhone } from '../lib/phone.js'
import { cssSky, readable, skyClass } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'
import { Icon } from './Icon.jsx'
import { Glass, placeOf } from './Lights.jsx'
import { Sky, useScale } from './Sky.jsx'

const sizes = (view, words, water) => ({ width: view.clientWidth, height: view.clientHeight, top: words.offsetHeight, side: parseFloat(getComputedStyle(words).paddingLeft), water: water.offsetHeight })

// The first screen of My deposit, see design/light/deposit-computer and deposit-phone: the PG, the amount, one sentence, the light, and
// one thing to do. children stand in the water. big: the large words, answer: words of that size are too long, so they are smaller.
// days: they are a number of days, whose letters need more room. slowly: the money came back, so the light takes its time.
export function DepositFirst({ name, big, answer, days, text, live, panes, sky: chosen, label, rise, slowly, onPointerDown, waiting, children }) {
  const { t } = useTranslation()
  const [view, words, water] = [useRef(null), useRef(null), useRef(null)]
  const [phone, narrow, scale] = [usePhone(), useNarrow(), useScale()]
  const same = useMemo(() => panes, [JSON.stringify(panes)])
  const count = same?.length ?? 0
  const seen = useMeasured([view, words, water], sizes, `${phone} ${narrow}`)
  const scene = useMemo(() => seen && depositSceneOf({ ...seen, count, phone, wide: !narrow }), [seen, count, phone, narrow])
  const place = useMemo(() => scene && placeOf(same, scene, scale), [scene, same, scale])

  // How far down the sky words stand, and how much light of the panes reaches them. In steps, so that a sky is not worked out again for each pixel.
  const until = scene ? Math.min(1, Math.ceil((seen.top / scene.ground) * 25) / 25) : 0.72
  const near = !scene || !same ? 0 : narrow || phone ? Number(nearGlow(scene.ground - scene.tall - seen.top, scene.tall).toFixed(1)) : 0.1
  const sky = readable(chosen, until, near)
  useTopSky(sky)
  return (
    <section className={`dep ${skyClass(sky)} ${slowly ? 'dep-back' : ''}`} style={{ '--on': sky.on, height: scene?.height, background: cssSky(sky, scene ? scene.ground / scene.height : 0.8) }} onPointerDown={onPointerDown}>
      <div ref={view} className="dep-view" aria-hidden="true" />
      {place && (
        <div className="layer">
          <Sky sky={sky} width={seen.width} height={scene.height} ground={place.ground} middle={place.left + place.width / 2} moving />
          <Glass key={same ? 'panes' : 'sheet'} panes={same} sky={sky} place={place} soon rise={rise} lasts={slowly ? 'back' : 'slow'} label={label} className={waiting ? 'opacity-70' : ''} />
        </div>
      )}
      <div ref={words} className="dep-words">
        <div className="dep-name">
          <h1>{name}</h1>
          <Link className="dep-settings" data-tour="settings" to="/me/settings" aria-label={t('nav.settings')}><Icon name="settings" /></Link>
        </div>
        {waiting ?? (
          <div aria-live={live ? 'polite' : undefined}>
            <h2 className={answer ? 'dep-answer' : `dep-big ${days ? 'dep-days' : ''}`} style={{ '--n': big.length }}>{big}</h2>
            <p className="dep-say">{text}</p>
          </div>
        )}
      </div>
      <div ref={water} className="dep-water in-water" style={{ top: scene?.ground }}>{children}</div>
    </section>
  )
}
