import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useMe } from '../lib/session.js'
import { LoadingPage, useLoading } from './Loading.jsx'
import { Page } from './Page.jsx'
import { Problem } from './Problem.jsx'

// Only a signpost. The server checks every staff request itself.
export function StaffOnly({ title, roles, children }) {
  const { t } = useTranslation()
  const { data: me, isPending, error, refetch } = useMe()
  if (useLoading(isPending)) return <LoadingPage title={title} />
  if (error) return <Page title={title}><h1>{title}</h1><Problem small title={t('common.notLoaded')} error={error} retry={refetch} /></Page>
  if (roles.includes(me.staff?.role)) return children
  return (
    <Page title={title}>
      <h1>{title}</h1>
      <p className="lead mt-3">{t('staff.only')}</p>
      <Link className="btn mt-6" to="/staff/signin">{t('staff.goSignin')}</Link>
    </Page>
  )
}
