import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { still } from '../lib/motion.js'
import { savedList } from '../lib/pgList.js'
import { usePhone } from '../lib/phone.js'
import { useSaveSettings } from '../lib/session.js'
import { useStays } from '../lib/stays.js'
import { OVER, stepsOf, tour } from '../lib/tour.js'
import { Icon } from './Icon.jsx'
import { Night } from './Night.jsx'
import { Pane } from './Pane.jsx'
import { Progress } from './Progress.jsx'

// Says once to each person who is signed in what the parts of My deposit are for. It asks first, on whichever of the two main pages they
// open first, and the page can be used all the time. The account remembers that it was shown, so it never comes back on another phone.
// The thing it speaks of has `data-tour` with the name of the step, and lights up through `data-at`, see app.css.
// at: the page that is open, /me or /pgs. Only the question stands on Find a PG.
export function Tour({ me, at: page }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isPhone = usePhone()
  const at = tour.use()
  const save = useSaveSettings()
  const seen = useRef(null)
  // On its way from Find a PG to My deposit. It stays where it is meanwhile.
  const crosses = useRef(false)
  const { data } = useStays({ enabled: page === '/me' })
  // Owners have pages of their own.
  // The page comes first: on slow internet the question waits until there is something to ask about.
  const list = savedList.use()
  const ready = !!(page === '/me' ? data : list)
  const isNew = ready && at === null && !me.user.toured && !me.owner
  useEffect(() => { if (isNew && tour.get() === null) { tour.go(0); save.mutate({ toured: true }) } }, [isNew])

  if (page === '/me') crosses.current = false
  const shown = at === 0 || (at > 0 && (page === '/me' || crosses.current))
  // While it leaves, it still says what it said last.
  if (shown) seen.current = at
  if (seen.current === null) return null

  const steps = stepsOf(isPhone)
  const step = Math.min(seen.current, steps.length)
  const key = step ? steps[step - 1] : 'ask'
  const last = step === steps.length
  const begins = last && data?.stays.length === 0
  const end = () => {
    tour.go(OVER)
    document.getElementById('main')?.focus({ preventScroll: true })
  }
  const go = (to) => {
    if (to > steps.length) { end(); if (begins) navigate('/me/start'); return }
    crosses.current = page !== '/me'
    tour.go(to)
    if (crosses.current) navigate('/me')
    // Everything it speaks of stands at the top of the page, or in the bar at the bottom.
    else if (to) window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' })
  }
  return (
    <Night
      label={t('tour.label')} className={shown ? 'tour' : 'tour gone'} inert={!shown} data-at={shown ? key : undefined}
      onKeyDown={(e) => { if (e.key === 'Escape') end() }}
    >
      <div className="tour-top">
        <Progress step={step} of={steps.length}>{t(step ? 'tour.step' : 'tour.steps', { step, count: steps.length })}</Progress>
        {step > 0 && <button type="button" className="shut" aria-label={t('tour.close')} onClick={end}><Icon name="close" /></button>}
      </div>
      <div role="status" className="tour-say">
        <div key={key}>
          <h2>{t(`tour.${key}.title`)}</h2>
          <p>{t(`tour.${key === 'find' && isPhone ? 'findPhone' : key}.text`)}</p>
        </div>
      </div>
      <div className="tour-acts">
        <Pane onClick={() => (step ? go(step - 1) : end())}>{t(step ? 'tour.back' : 'tour.no')}</Pane>
        <button type="button" className="btn" onClick={() => go(step + 1)}>{t(step ? `tour.next.${last ? (begins ? 'record' : 'end') : steps[step]}` : 'tour.start')}</button>
      </div>
    </Night>
  )
}
