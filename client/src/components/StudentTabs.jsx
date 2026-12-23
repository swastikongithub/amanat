import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'

export const STUDENT_PAGES = [['/me', 'overview'], ['/me/rent', 'rent'], ['/me/proof', 'proof'], ['/me/photos', 'photos'], ['/me/leaving', 'leaving'], ['/me/refund', 'refund']]

// Two pages have no tab of their own.
const PARENT = { '/me/last-day': '/me/leaving', '/me/case-file': '/me/refund' }

// Settings and the five steps belong to the account, not to one stay.
export const onDeposit = (pathname) => pathname.startsWith('/me') && !['/me/settings', '/me/start'].includes(pathname)

export function StudentTabs() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const bar = useRef(null)
  // On a phone the row scrolls sideways: bring the open page into view.
  useEffect(() => {
    const here = bar.current.querySelector('[aria-current=page]')
    if (here) bar.current.scrollLeft = here.offsetLeft - bar.current.offsetLeft - 16
  }, [pathname])
  return (
    <nav aria-label={t('tabs.label')} className="stu border-b border-line">
      <div ref={bar} className="w tabs">
        {STUDENT_PAGES.map(([to, key]) => <Link key={to} to={to} aria-current={(PARENT[pathname] ?? pathname) === to ? 'page' : undefined}>{t(`tabs.${key}`)}</Link>)}
      </div>
    </nav>
  )
}
