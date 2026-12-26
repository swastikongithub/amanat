import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { still } from '../lib/motion.js'
import { usePhone } from '../lib/phone.js'
import { useMe } from '../lib/session.js'
import { place, stepsOf, toured } from '../lib/tour.js'
import { Icon } from './Icon.jsx'
import { Night } from './Night.jsx'
import { Pane } from './Pane.jsx'
import { Progress } from './Progress.jsx'

// Says once, on a first visit, what each thing on Find a PG is for. It asks first, and the page can be used all the time.
// The thing it speaks of has `data-tour` with the name of the step, and lights up through `data-at`, see app.css.
// ready: there are PGs to talk about. lights: some of them have records.
export function Tour({ ready, lights }) {
  const { t } = useTranslation()
  const isPhone = usePhone()
  const { data: me } = useMe()
  const [at, setAt] = useState(place.at)
  const [over, setOver] = useState(false)
  // Nobody who has an account is new. Until we know who this is, nothing shows.
  const shown = at !== null && !!me && !me.user && (at > 0 || ready)
  useEffect(() => { if (shown) toured.set(true) }, [shown])
  if (!shown) return null

  const steps = stepsOf(isPhone)
  const step = Math.min(at, steps.length)
  const key = step ? steps[step - 1] : 'ask'
  const words = key === 'pg' && lights ? 'pgLit' : key
  const end = () => {
    place.at = null
    setOver(true)
    document.getElementById('main')?.focus({ preventScroll: true })
  }
  const go = (to) => {
    if (to > steps.length) { end(); return }
    place.at = to
    setAt(to)
    // On a phone the list may have moved, or the night lies over the thing. What stands in a bar is always in view.
    if (isPhone && to) document.querySelector(`main [data-tour=${steps[to - 1]}]`)?.scrollIntoView({ block: 'end', behavior: still() ? 'auto' : 'smooth' })
  }
  return (
    <Night
      label={t('tour.label')} className={over ? 'tour gone' : 'tour'} inert={over} data-at={over ? undefined : key}
      onKeyDown={(e) => { if (e.key === 'Escape') end() }}
    >
      <div className="tour-top">
        <Progress step={step} of={steps.length}>{t(step ? 'tour.step' : 'tour.steps', { step, count: steps.length })}</Progress>
        {step > 0 && <button type="button" className="shut" aria-label={t('tour.close')} onClick={end}><Icon name="close" /></button>}
      </div>
      <div role="status" className="tour-say">
        <h2>{t(`tour.${words}.title`)}</h2>
        <p>{t(`tour.${words}.text`)}</p>
      </div>
      <div className="tour-acts">
        <Pane onClick={() => (step ? go(step - 1) : end())}>{t(step ? 'tour.back' : 'tour.no')}</Pane>
        <button type="button" className="btn" onClick={() => go(step + 1)}>{t(step ? `tour.next.${steps[step] ?? 'end'}` : 'tour.start')}</button>
      </div>
    </Night>
  )
}
