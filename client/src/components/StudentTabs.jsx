import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { chooseRecord, useRecord } from '../lib/record.js'
import { useMe } from '../lib/session.js'
import { useStays } from '../lib/stays.js'

const PAGES = [['/me', 'overview'], ['/me/rent', 'rent'], ['/me/proof', 'proof'], ['/me/photos', 'photos'], ['/me/leaving', 'leaving'], ['/me/refund', 'refund']]
export function useStudentPages() {
  const { data: me } = useMe()
  return me?.ratings ? [...PAGES, ['/me/reviews', 'reviews']] : PAGES
}

// These pages have no tab of their own.
const PARENT = { '/me/last-day': '/me/leaving', '/me/case-file': '/me/refund', '/me/share': '/me/refund' }

// Which step of the tour speaks of a page.
const TOUR = { rent: 'rent', proof: 'proof', photos: 'proof', leaving: 'leaving', refund: 'leaving' }

// Settings belong to the account, not to one stay.
export const onDeposit = (pathname) => pathname.startsWith('/me') && pathname !== '/me/settings'

export function StudentTabs() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const bar = useRef(null)
  const pages = useStudentPages()
  const { data: me } = useMe()
  const stays = useStays({ enabled: !!me?.user }).data?.stays
  const stay = useRecord(stays)
  // On a phone the row scrolls sideways: bring the open page to the middle, with its neighbours beside it.
  useEffect(() => {
    const here = bar.current.querySelector('[aria-current=page]')
    if (here) bar.current.scrollLeft = here.offsetLeft - bar.current.offsetLeft - (bar.current.clientWidth - here.offsetWidth) / 2
  }, [pathname, stays?.length])
  return (
    <nav aria-label={t('tabs.label')} className="stu">
      <div className="bar">
        <div ref={bar} className="tabs min-w-0 flex-1">
          {pages.map(([to, key]) => <Link key={to} to={to} data-tour={TOUR[key]} aria-current={(PARENT[pathname] ?? pathname) === to ? 'page' : undefined}>{t(`tabs.${key}`)}</Link>)}
        </div>
        {/* My deposit lists the other ones by itself. */}
        {stays?.length > 1 && pathname !== '/me' && (
          <select className="in short w-36 shrink-0 text-ink" aria-label={t('tabs.which')} value={stay.id} onChange={(e) => chooseRecord(e.target.value)}>
            {stays.map((s) => <option key={s.id} value={s.id}>{s.pg.name}</option>)}
          </select>
        )}
      </div>
    </nav>
  )
}
