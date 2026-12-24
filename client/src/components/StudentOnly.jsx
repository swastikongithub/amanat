import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'
import { useMe } from '../lib/session.js'
import { useRecord } from '../lib/record.js'
import { useStays } from '../lib/stays.js'
import { LoadingPage, useLoading } from './Loading.jsx'
import { OtherRecords } from './OtherRecords.jsx'
import { Page } from './Page.jsx'
import { Problem } from './Problem.jsx'

// Sends a visitor to sign in, and back here afterwards. The server checks every request itself.
export function StudentOnly({ title, loading = <LoadingPage title={title} />, children }) {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const { data: me, isPending, error, refetch } = useMe()
  if (useLoading(isPending)) return loading
  if (error) return <Page title={title}><h1>{title}</h1><Problem title={t('common.notLoaded')} error={error} retry={refetch} /></Page>
  if (!me.user) return <Navigate to={`/signin?next=${encodeURIComponent(pathname + search)}`} replace />
  return children(me.user)
}

// A record without an amount cannot show anything yet.
function Unfinished({ title, stay }) {
  const { t } = useTranslation()
  return (
    <Page title={title}>
      <h1>{t('deposit.unfinished')}</h1>
      <p className="lead mt-3">{t('deposit.unfinishedText', { n: stay.step })}</p>
      <Link className="btn mt-6" to="/me/start">{t('deposit.carryOn')}</Link>
      <div className="mt-14"><OtherRecords stay={stay} /></div>
    </Page>
  )
}

// A page about one stay.
export function StayPage({ title, failed, needsDeposit, loading = <LoadingPage title={title} />, children }) {
  const { t } = useTranslation()
  const { data, isPending, error, refetch } = useStays()
  const stay = useRecord(data?.stays)
  if (useLoading(isPending)) return loading
  if (!data) return <Page title={title}><h1>{title}</h1><Problem title={failed} error={error} retry={refetch} /></Page>
  if (stay && !(needsDeposit && !stay.deposit)) return children(stay)
  if (stay) return <Unfinished title={title} stay={stay} />
  return (
    <Page title={title}>
      <h1>{t('deposit.none')}</h1>
      <p className="lead mt-3">{t('deposit.noneText')}</p>
      <Link className="btn mt-6" to="/me/start">{t('deposit.start')}</Link>
    </Page>
  )
}
