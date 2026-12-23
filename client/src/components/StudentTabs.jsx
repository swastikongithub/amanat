import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation } from 'react-router'

export const STUDENT_PAGES = [['/me', 'overview'], ['/me/rent', 'rent'], ['/me/proof', 'proof'], ['/me/photos', 'photos']]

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
        {STUDENT_PAGES.map(([to, key]) => <NavLink key={to} to={to} end>{t(`tabs.${key}`)}</NavLink>)}
      </div>
    </nav>
  )
}
