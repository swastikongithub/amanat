import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { useMe, useSignOut } from '../lib/session.js'
import { onDeposit } from './StudentTabs.jsx'

const SITE = [['/pgs', 'find'], ['/compare', 'compare'], ['/how', 'how']]
// Checkers only see what they can open.
const STAFF = { reviewer: [['/staff', 'queue']], admin: [['/staff', 'queue'], ['/staff/pgs', 'pgList'], ['/staff/messages', 'messages'], ['/staff/log', 'log']] }
// Pages without a link of their own belong to one that has it.
const HOME = [[/^\/owners\//, '/pgs'], [/^\/staff\/(cases|stays|reviews)\//, '/staff']]

export function Header({ staff }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const signOut = useSignOut(staff)
  const menu = useRef(null)
  const { pathname } = useLocation()
  const links = staff ? (STAFF[me?.staff?.role] ?? []) : SITE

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

  const here = HOME.find(([path]) => path.test(pathname))?.[1] ?? links.map(([to]) => to).filter((to) => pathname === to || pathname.startsWith(`${to}/`)).at(-1)
  const page = ([to, key], className) => <Link key={to} className={className} to={to} aria-current={to === here ? 'page' : undefined}>{t(`nav.${key}`)}</Link>
  const account = (className) => (staff
    ? me?.staff && <button className={className} disabled={signOut.isPending} onClick={() => signOut.mutate()}>{t('nav.leave')}</button>
    : me?.user ? <NavLink className={className} to="/me/settings">{t('nav.settings')}</NavLink> : <NavLink className={className} to="/signin">{t('nav.signIn')}</NavLink>)
  const deposit = (className) => <Link className={className} to="/me" aria-current={onDeposit(pathname) ? 'page' : undefined}>{t('nav.deposit')}</Link>

  return (
    <header className="head">
      <div className="w bar">
        <Link className="logo" to={staff ? '/staff' : '/pgs'}>Amanat</Link>
        <nav aria-label={t('nav.main')} className="nav">
          {links.map((l) => page(l))}
        </nav>
        {!staff && deposit('mine wide-only')}
        {account('mine wide-only')}
        {links.length > 0 && (
          // A new page closes the menu.
          <details key={pathname} className="menu" ref={menu}>
            <summary>{t('nav.menu')}</summary>
            <div>
              {links.map((l) => page(l, 'lnk'))}
              {!staff && deposit('lnk')}
              {account('lnk')}
            </div>
          </details>
        )}
      </div>
    </header>
  )
}
