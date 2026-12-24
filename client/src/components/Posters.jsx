import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SKIES, skyVars } from '../lib/skies.js'

// Six moments of a deposit, in the same order as "posters" in the words file.
const COLOURS = ['Soft morning', 'Morning', 'Soft morning', 'Morning', 'Soft morning', 'Morning'].map((name) => skyVars(SKIES[name]))

export function Posters() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(0)
  const steps = t('posters', { returnObjects: true })
  return (
    <section className="posters" aria-label={t('signin.steps')}>
      <div className="over">
        <p className="lead">{t('signin.say')}</p>
        <p className="cash">₹14,000</p>
        <p className="line" aria-live="polite">{steps[open].name}. {steps[open].text}</p>
      </div>
      {steps.map(({ name, text }, i) => (
        <button
          key={name} type="button" className="poster" style={COLOURS[i]} aria-pressed={i === open} aria-label={`${name} ${text}`}
          onClick={() => setOpen(i)} onMouseEnter={() => setOpen(i)} onFocus={() => setOpen(i)}
        >
          <i className="sky" /><span><b>{name}</b>{' '}<em>{text}</em></span>
        </button>
      ))}
    </section>
  )
}
