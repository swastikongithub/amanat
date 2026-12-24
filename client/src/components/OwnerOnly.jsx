import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useOwnerPgs } from '../lib/owner.js'
import { Page } from './Page.jsx'
import { Problem } from './Problem.jsx'
import { LoadingPage, useLoading } from './Loading.jsx'

// Only a signpost. The server checks on every request which PGs this person was verified for.
export function OwnerOnly({ title, children }) {
  const { t } = useTranslation()
  const { data, error, isPending, refetch } = useOwnerPgs()
  if (useLoading(isPending)) return <LoadingPage title={title} />
  if (data) return children(data.pgs)
  const signIn = error.status === 401
  return (
    <Page title={title}>
      <h1>{title}</h1>
      {signIn || error.status === 403 ? <><p className="lead mt-3">{t(signIn ? 'myPg.signIn' : 'myPg.claimFirst')}</p><Link className="btn mt-6" to={signIn ? '/signin?next=/owner' : '/owners'}>{t(signIn ? 'nav.signIn' : 'foot.claim')}</Link></> : <Problem small title={t('myPg.failed')} error={error} retry={refetch} />}
    </Page>
  )
}
