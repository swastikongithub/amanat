import { useTranslation } from 'react-i18next'
import { enoughProof } from '../lib/stays.js'
import { Pane } from './Pane.jsx'

// Invites a student to review a PG that they have a record for.
export function WriteBox({ stay }) {
  const { t } = useTranslation()
  return (
    <div className="mt-8">
      <h3 className="wrap-anywhere">{t('myReviews.write', { name: stay.pg.name })}</h3>
      <p className="mt-1">{t(enoughProof(stay) ? 'myReviews.enough' : 'myReviews.notEnough')} {!stay.case.movedOutOn && t('myReviews.hold')}</p>
      <Pane className="mt-4" arrow="next" to={`/pgs/${stay.pg.id}/review`}>{t('reviews.write')}</Pane>
    </div>
  )
}
