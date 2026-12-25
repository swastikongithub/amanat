import { useTranslation } from 'react-i18next'
import { enoughProof } from '../lib/stays.js'
import { Pane } from './Pane.jsx'

// Invites a student to review a PG that they have a record for. as: the heading that comes next on its page.
export function WriteBox({ stay, as: Heading = 'h3', className = 'mt-8' }) {
  const { t } = useTranslation()
  return (
    <div className={className}>
      <Heading className="wrap-anywhere">{t('myReviews.write', { name: stay.pg.name })}</Heading>
      <p className="mt-1">{t(enoughProof(stay) ? 'myReviews.enough' : 'myReviews.notEnough')} {!stay.case.movedOutOn && t('myReviews.hold')}</p>
      <Pane className="mt-4" arrow="next" to={`/pgs/${stay.pg.id}/review`}>{t('reviews.write')}</Pane>
    </div>
  )
}
