import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { useMe, useSignOut } from '../lib/session.js'

const SITE = [['/pgs', 'find'], ['/compare', 'compare'], ['/how', 'how']]
const STAFF = [['/staff/pgs', 'pgList']]

export function Header({ staff }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const signOut = useSignOut(staff)
  const menu = useRef(null)
  const { pathname } = useLocation()
  const links = staff ? (me?.staff ? STAFF : []) : SITE
  const signedIn = staff ? me?.staff : me?.user

  useEffect(() => {
    const close = (e) => {
      if (!menu.current?.open || (e.type === 'pointerdown' && menu.current.contains(e.target)) || (e.type === 'keydown' && e.key !== 'Escape')) return
      menu.current.open = false
      if (e.type === 'keydown') menu.current.querySelector('summary').focus()
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [])

  const account = (className) => signedIn
    ? <button className={className} disabled={signOut.isPending} onClick={() => signOut.mutate()}>{t(staff ? 'nav.leave' : 'nav.signOut')}</button>
    : !staff && <NavLink className={className} to="/signin">{t('nav.signIn')}</NavLink>

  return (
    <header className="head">
      <div className="w bar">
        <Link className="logo" to={staff ? '/staff/pgs' : '/pgs'}>Amanat</Link>
        <nav aria-label={t('nav.main')} className="nav">
          {links.map(([to, key]) => <NavLink key={to} to={to}>{t(`nav.${key}`)}</NavLink>)}
        </nav>
        {account('mine wide-only')}
        {(links.length > 0 || signedIn) && (
          // A new page closes the menu.
          <details key={pathname} className="menu" ref={menu}>
            <summary>{t('nav.menu')}</summary>
            <div>
              {links.map(([to, key]) => <NavLink key={to} className="lnk" to={to}>{t(`nav.${key}`)}</NavLink>)}
              {account('lnk')}
            </div>
          </details>
        )}
      </div>
    </header>
  )
}
