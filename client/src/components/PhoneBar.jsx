import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { lastSearch } from '../lib/pgList.js'
import { useSkyOnTop } from '../lib/top.js'
import { onDeposit } from './StudentTabs.jsx'

// Clear over the water of a first screen, and white as soon as the white page comes up under its words.
// A first screen with data-bar="white" ends above the bar. With very large text it runs on below, and there the bar stays white too.
function useOverSky() {
  const sky = useSkyOnTop()
  const [over, setOver] = useState(true)
  useEffect(() => {
    if (!sky) return
    const look = () => {
      const first = document.getElementById('main').firstElementChild
      setOver(!!first && first.dataset.bar !== 'white' && first.getBoundingClientRect().bottom > window.innerHeight - 24)
    }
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
  const search = lastSearch.use()
  return (
    <nav aria-label={t('nav.quick')} className={clear ? 'dock clear' : 'dock'}>
      <NavLink to={`/pgs${search}`}>{t('nav.find')}</NavLink>
      <Link to="/me" aria-current={onDeposit(pathname) ? 'page' : undefined}>{t('nav.deposit')}</Link>
      <NavLink to="/help">{t('foot.help')}</NavLink>
    </nav>
  )
}
