import { useTranslation } from 'react-i18next'
import { costSteps, fits } from '../lib/find.js'
import { inr } from '../lib/format.js'
import { Choices } from './Field.jsx'

// Any cost, and two or three amounts that make a difference for these PGs. mine: the amount that was chosen before.
// Until the PGs are there, nobody can say that their cost is not known.
export function Cost({ pgs, value, mine, most, onChange, ...choices }) {
  const { t } = useTranslation()
  const steps = costSteps(pgs ?? [], mine, most)
  if (pgs && !steps.length) return <p className="s mt-2">{t(pgs.some((pg) => fits(pg, { max: Infinity })) ? 'find.oneCost' : 'find.way.unknown')}</p>
  return <Choices {...choices} value={value} onChange={onChange} options={[['', t('find.anyCost')], ...steps.map((amount) => [amount, inr(amount * 100)])]} />
}
