import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { whenIdle } from '../lib/motion.js'
import { useOwnerPgs } from '../lib/owner.js'
import { useMe, useSignOut } from '../lib/session.js'
import { Button } from './Button.jsx'
import { Icon } from './Icon.jsx'
import { onDeposit } from './StudentTabs.jsx'
import { toast } from './Toast.jsx'

// Checkers only see what they can open.
const STAFF = { reviewer: [['/staff', 'queue']], admin: [['/staff', 'queue'], ['/staff/pgs', 'pgList'], ['/staff/messages', 'messages'], ['/staff/log', 'log']] }
// Staff pages without a link of their own belong to the queue.
const CHECK = /^\/staff\/(cases|stays|reviews|words|answers|claims)\//

export function Header({ staff, owner }) {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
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
  const page = (to, key, { className, tour, now = here === to } = {}) => <Link key={to} className={className} data-tour={tour} to={to} aria-current={now ? 'page' : undefined}>{t(`nav.${key}`)}</Link>
  const wide = { className: 'wide-only' }
  // Until we know who this is, the place of "Sign in" stays empty: nobody who is in may read it, not even for a moment.
  // After signing in, people go on with what they were doing.
  const signIn = pathname === '/signin' ? pathname : `/signin?next=${encodeURIComponent(pathname + search)}`
  return (
    <header className="head">
      <div className="bar">
        <Link className="logo" to={staff ? '/staff' : '/'}>{staff ? t('nav.staff') : 'Amanat'}</Link>
        {staff || owner ? (
          <>
            <nav aria-label={t('nav.main')} className="nav many">
              {staff ? (STAFF[me?.staff?.role] ?? []).map(([to, key]) => page(to, key)) : <>{page('/owner', 'yourPg')}{shown && page(`/pgs/${shown.id}`, 'seen')}</>}
            </nav>
            {(staff ? me?.staff : me?.user) && <Button className="leave" busy={signOut.isPending || signOut.isSuccess} onClick={() => signOut.mutate(undefined, { onError: () => toast(t('nav.stillIn')) })}>{t('nav.leave')}</Button>}
          </>
        ) : (
          <nav aria-label={t('nav.main')} className="nav">
            <button type="button" data-tour="find" aria-haspopup="dialog" onClick={() => { setSearching(true); if (!Search) load() }}><Icon name="search" />{t('nav.search')}</button>
            {page('/compare', 'compare', { ...wide, tour: 'find' })}
            {page('/me', 'deposit', { ...wide, now: onDeposit(pathname) })}
            {me?.owner && page('/owner', 'yourPg', wide)}
            {me?.user ? page('/me/settings', 'settings', { ...(here === '/pgs' && wide), tour: 'settings' }) : page(signIn, 'signIn', { className: [here === '/pgs' && 'wide-only', isPending && 'invisible'].filter(Boolean).join(' ') })}
          </nav>
        )}
      </div>
      {Search && !staff && !owner && <Search open={searching} onClose={() => setSearching(false)} />}
    </header>
  )
}
