import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { useSkyOnTop } from '../lib/top.js'
import { onDeposit } from './StudentTabs.jsx'

// Clear over the water of a first screen, and white as soon as the white page comes up under its words.
function useOverSky() {
  const sky = useSkyOnTop()
  const [over, setOver] = useState(true)
  useEffect(() => {
    if (!sky) return
    const look = () => setOver(document.getElementById('main').firstElementChild?.getBoundingClientRect().bottom > window.innerHeight - 24)
    look()
    window.addEventListener('scroll', look, { passive: true })
    window.addEventListener('resize', look)
    return () => { window.removeEventListener('scroll', look); window.removeEventListener('resize', look) }
  }, [sky])
  return !!sky && over
}

export function PhoneBar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const clear = useOverSky()
  return (
    <nav aria-label={t('nav.quick')} className={clear ? 'dock clear' : 'dock'}>
      <NavLink to="/pgs">{t('nav.find')}</NavLink>
      <Link to="/me" aria-current={onDeposit(pathname) ? 'page' : undefined}>{t('nav.deposit')}</Link>
      <NavLink to="/help">{t('foot.help')}</NavLink>
    </nav>
  )
}
