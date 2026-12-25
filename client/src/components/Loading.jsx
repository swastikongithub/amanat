import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMe } from '../lib/session.js'
import { flatSky } from '../lib/skies.js'
import { pickSky } from '../lib/sky.js'
import { useTopSky } from '../lib/top.js'
import { Page } from './Page.jsx'

const FIRST = 200 // ms before grey shapes appear
// A page that opens with its sky and clear glass shows something already, so its shapes wait longer. On a slow phone the answer often comes in between.
export const ON_SKY = 400
const LEAST = 400 // ms that they stay, once someone has seen them

let lastSeen = -Infinity
// Grey shapes in the places of what is coming. They wait a moment, because most answers are faster than that.
// One loading page often follows another. Then the shapes go on, and do not blink.
export function Shapes({ label, className = '', first = FIRST, children }) {
  const { t } = useTranslation()
  const [again] = useState(() => performance.now() - lastSeen < 100)
  const from = useRef(performance.now())
  useEffect(() => () => { if (again || performance.now() - from.current > first) lastSeen = performance.now() }, [again])
  return <div role="status" aria-label={label ?? t('common.loading')} className={`shapes ${again ? 'at-once' : ''} ${className}`} style={{ '--first': `${first}ms` }}>{children}</div>
}

// True while something loads, and a little longer when its shapes have only just appeared.
export function useLoading(pending, first = FIRST) {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!pending) return
    let seen
    const wait = setTimeout(() => { seen = performance.now(); setHeld(true) }, first)
    return () => { clearTimeout(wait); if (seen) setTimeout(() => setHeld(false), LEAST - (performance.now() - seen)) }
  }, [pending])
  return pending || held
}

export const Lines = ({ n = 3 }) => Array.from({ length: n }, (_, i) => <b key={i} className="sk my-5" />)

// While something loads, the page is as tall as the screen. Otherwise the footer shows first and then jumps away.
export function LoadingPage({ title }) {
  return <Page title={title} className="w page min-h-svh"><h1>{title}</h1><Shapes className="mt-8"><Lines /></Shapes></Page>
}

// My deposit: its sky is there from the first moment, and the amount appears on it.
export function LoadingDeposit() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  useTopSky(flatSky(pickSky(me?.user?.background, 'Soft morning')))
  return (
    <Page title={t('deposit.title')} className="min-h-svh">
      <section className="now on-sky"><div className="now-in"><div className="now-top"><h1>{t('deposit.title')}</h1></div><Shapes className="mt-12"><b className="sk h-24 w-80 max-w-full" /><b className="sk w-60" /></Shapes></div></section>
    </Page>
  )
}
