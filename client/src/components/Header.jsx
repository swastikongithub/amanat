import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { still, whenIdle } from '../lib/motion.js'
import { useOwnerPgs } from '../lib/owner.js'
import { usePgList } from '../lib/pgList.js'
import { useMe, useSignOut } from '../lib/session.js'
import { Button } from './Button.jsx'
import { Icon } from './Icon.jsx'
import { onDeposit } from './StudentTabs.jsx'

// Checkers only see what they can open.
const STAFF = { reviewer: [['/staff', 'queue']], admin: [['/staff', 'queue'], ['/staff/pgs', 'pgList'], ['/staff/messages', 'messages'], ['/staff/log', 'log']] }
// Staff pages without a link of their own belong to the queue.
const CHECK = /^\/staff\/(cases|stays|reviews|words|answers|claims)\//

// On a phone, Find a PG has the way down to its list here. Its number follows the filters.
function ToList() {
  const { t } = useTranslation()
  const { list } = usePgList()
  const total = list.data?.total
  // Nothing to go down to.
  if (total === 0 || (list.isError && !list.data)) return null
  const go = (e) => {
    e.preventDefault()
    const target = document.getElementById('list')
    target?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' })
    target?.focus({ preventScroll: true })
  }
  return <a className="only-phone" href="#list" onClick={go}>{total ? t('nav.all', { count: total }) : t('nav.allPgs')}</a>
}

export function Header({ staff, owner }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const signOut = useSignOut(staff)
  const { pathname, search } = useLocation()
  const { data: mine } = useOwnerPgs(!!owner && !!me?.owner)
  const [params] = useSearchParams()
  const [searching, setSearching] = useState(false)
  // Nobody searches in the first second, so its code comes when the page can be used, or with the first press.
  const [Search, setSearch] = useState(null)
  const load = () => import('./Search.jsx').then((m) => setSearch(() => m.Search), () => {})
  useEffect(() => whenIdle(load), [])
  // The page of the PG that is open now, as students see it.
  const shown = mine?.pgs.find((p) => p.id === params.get('pg')) ?? mine?.pgs[0]
  const here = CHECK.test(pathname) ? '/staff' : pathname
  const page = (to, key, { className, now = here === to } = {}) => <Link key={to} className={className} to={to} aria-current={now ? 'page' : undefined}>{t(`nav.${key}`)}</Link>
  const wide = { className: 'wide-only' }
  // After signing in, people go on with what they were doing.
  const signIn = pathname === '/signin' ? pathname : `/signin?next=${encodeURIComponent(pathname + search)}`
  return (
    <header className="head">
      <div className="bar">
        <Link className="logo" to={staff ? '/staff' : '/pgs'}>{staff ? t('nav.staff') : 'Amanat'}</Link>
        {staff || owner ? (
          <>
            <nav aria-label={t('nav.main')} className="nav many">
              {staff ? (STAFF[me?.staff?.role] ?? []).map(([to, key]) => page(to, key)) : <>{page('/owner', 'yourPg')}{shown && page(`/pgs/${shown.id}`, 'seen')}</>}
            </nav>
            {(staff ? me?.staff : me?.user) && <Button className="leave" busy={signOut.isPending} onClick={() => signOut.mutate()}>{t('nav.leave')}</Button>}
          </>
        ) : (
          <nav aria-label={t('nav.main')} className="nav">
            <button type="button" aria-haspopup="dialog" onClick={() => { setSearching(true); if (!Search) load() }}><Icon name="search" />{t('nav.search')}</button>
            {page('/compare', 'compare', wide)}
            {page('/me', 'deposit', { ...wide, now: onDeposit(pathname) })}
            {me?.owner && page('/owner', 'yourPg', wide)}
            {pathname === '/pgs' && <ToList />}
            {me?.user ? page('/me/settings', 'settings', here === '/pgs' ? wide : {}) : page(signIn, 'signIn', here === '/pgs' ? wide : {})}
          </nav>
        )}
      </div>
      {Search && !staff && !owner && <Search open={searching} onClose={() => setSearching(false)} />}
    </header>
  )
}
