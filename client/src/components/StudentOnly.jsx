import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'
import { useMe } from '../lib/session.js'
import { useStays } from '../lib/stays.js'
import { Page } from './Page.jsx'
import { Problem } from './Problem.jsx'

export function LoadingPage({ title }) {
  const { t } = useTranslation()
  return <Page title={title}><h1>{title}</h1><div role="status" aria-label={t('common.loading')} className="mt-8"><b className="sk h-5" /><b className="sk h-5" /><b className="sk h-5" /></div></Page>
}

// Sends a visitor to sign in, and back here afterwards. The server checks every request itself.
export function StudentOnly({ title, children }) {
  const { pathname, search } = useLocation()
  const { data: me, isPending, error, refetch } = useMe()
  if (isPending) return <LoadingPage title={title} />
  if (error) return <Page title={title}><h1>{title}</h1><Problem title={title} error={error} retry={refetch} /></Page>
  if (!me.user) return <Navigate to={`/signin?next=${encodeURIComponent(pathname + search)}`} replace />
  return children(me.user)
}

// A page about the newest stay.
export function StayPage({ title, failed, children }) {
  const { t } = useTranslation()
  const { data, isPending, error, refetch } = useStays()
  if (isPending) return <LoadingPage title={title} />
  if (!data) return <Page title={title}><h1>{title}</h1><Problem title={failed} error={error} retry={refetch} /></Page>
  if (data.stays.length) return children(data.stays[0])
  return (
    <Page title={title}>
      <h1>{t('deposit.none')}</h1>
      <p className="lead mt-3">{t('deposit.noneText')}</p>
      <Link className="btn mt-6" to="/me/start">{t('deposit.start')}</Link>
    </Page>
  )
}
