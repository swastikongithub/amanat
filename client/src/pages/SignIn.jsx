import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { DevSignIn } from '../components/DevSignIn.jsx'
import { GoogleButton } from '../components/GoogleButton.jsx'
import { Icon } from '../components/Icon.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { YourPane } from '../components/YourPane.jsx'
import { SECONDS, still } from '../lib/motion.js'
import { usePhone } from '../lib/phone.js'
import { growing } from '../lib/pressed.js'
import { useMe, useSignIn } from '../lib/session.js'
import { LIGHT, nextOf, stepOf, wayOf, wrongOf } from '../lib/signin.js'
import { useStays } from '../lib/stays.js'
import { stored } from '../lib/stored.js'

// Somebody has signed in here before: only that, not who. Then "Sign in" goes straight to Google. Anywhere else the two questions come first.
const beenIn = stored('amanat.beenIn', false)

// The staff sign-in says the same.
const HEADING = { start: 'signin.start', age: 'signin.age', young: 'signin.young', keep: 'signin.keep' }

// The sizes that the sky needs, measured together with the step they belong to, so that both change in the same frame.
function useRoom(step, phone) {
  const [box, column] = [useRef(null), useRef(null)]
  const [room, setRoom] = useState(null)
  useLayoutEffect(() => {
    const measure = () => {
      const [all, words, water] = [box.current, column.current, column.current.parentElement].map((el) => el.getBoundingClientRect())
      const now = { step, phone, width: all.width, height: all.height, ground: water.top - all.top, column: { left: words.left - all.left, width: words.width } }
      setRoom((old) => (JSON.stringify(old) === JSON.stringify(now) ? old : now))
    }
    measure()
    const watch = new ResizeObserver(measure)
    for (const el of [box.current, column.current.parentElement]) watch.observe(el)
    return () => watch.disconnect()
  }, [step, phone])
  return { box, column, room }
}

function Facts() {
  const { t } = useTranslation()
  return (
    <>
      <ul className="enter-facts">
        {t('signin.facts', { returnObjects: true }).map(([what, how]) => <li key={what}><b>{what}</b><span>{how}</span></li>)}
      </ul>
      <Pane quiet to="/privacy">{t('signin.read')}</Pane>
    </>
  )
}

// The pages that most people go to from here. Their code comes while the light fills.
const AHEAD = { '/me': () => import('./Deposit.jsx'), '/me/start': () => import('./Start.jsx') }
const STAYS = 1.1 // seconds, to read a name, before the door opens
const LONGEST_NAME = 12 // letters

// Back from Google. The pane is full, the night is over, and the pane opens like a door to the page they were going to.
function Arrive({ user, isNew, to }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const phone = usePhone()
  const { box, column, room } = useRoom('arrived', phone)
  const heading = useRef(null)
  const [opens, setOpens] = useState(false)
  const path = to.split(/[?#]/)[0]
  useStays({ enabled: !!user && path.startsWith('/me') })
  useEffect(() => { AHEAD[path]?.().catch(() => {}) }, [])
  useEffect(() => {
    if (!user) return
    heading.current.focus({ preventScroll: true })
    let gone = false
    const go = () => { if (!gone) navigate(to, { replace: true, viewTransition: growing() }); gone = true }
    const key = (e) => ['Enter', ' ', 'Escape'].includes(e.key) && go()
    const waits = [setTimeout(() => setOpens(true), STAYS * 1000), setTimeout(go, (STAYS + SECONDS.slow) * 1000)]
    window.addEventListener('pointerdown', go)
    window.addEventListener('keydown', key)
    return () => { waits.forEach(clearTimeout); window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', key) }
  }, [!!user])
  // A very long name would break in the middle of a word on a phone. Then the greeting stands without it.
  const first = user?.name?.trim().split(/\s+/)[0]
  const name = first?.length <= LONGEST_NAME ? first : ''
  const hello = isNew ? 'signin.lit' : 'signin.again'
  const words = <div className="enter-words"><p className="enter-lead">{user ? t(path === '/me/start' ? 'signin.litNext' : isNew ? 'signin.litIn' : 'signin.againText') : '\u00a0'}</p></div>
  return (
    <Page title={t('nav.signIn')} className="">
      <section ref={box} className="enter on-sky arrived">
        {room && <YourPane light={user ? LIGHT.in : LIGHT.keep} room={room} arrives dawn={!!user} opens={opens} />}
        <div className="enter-sky">
          <div className="enter-top"><span className="logo">Amanat</span></div>
          <h1 ref={heading} tabIndex={-1} className="text-answer">{user && (name ? t(`${hello}Name`, { name }) : t(hello))}</h1>
          {!phone && words}
        </div>
        <div className="enter-water in-water"><div ref={column}>{phone && words}</div></div>
      </section>
    </Page>
  )
}

export default function SignIn() {
  const { data: me, isPending } = useMe()
  const [params] = useSearchParams()
  const came = params.get('in')
  const arrives = !!came && !still()
  const to = wayOf(params, window.location.origin)
  // Until now the page was dark by itself, see index.html. From here on the sky says what lies behind it.
  useEffect(() => { document.documentElement.style.background = '' }, [])
  useEffect(() => { if (me?.user) beenIn.set(true) }, [!!me?.user])
  if (arrives && (me?.user || isPending)) return <Arrive user={me?.user} isNew={came === 'new'} to={to} />
  // Whoever is in already goes on to where they were going.
  if (me?.user) return <Navigate to={to} replace />
  return <Ask me={me} />
}

function Ask({ me }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const phone = usePhone()
  const signIn = useSignIn()
  // "Yes" is kept with the page in the history, for Back from Google. That someone is younger is never written down anywhere.
  const [adult, setAdult] = useState(state?.adult === true)
  const [young, setYoung] = useState(false)
  const step = young ? 'young' : stepOf(params, adult)
  const { box, column, room } = useRoom(step, phone)
  const heading = useRef(null)
  const shown = useRef(step)
  const next = nextOf(params)
  const steps = state?.steps ?? 0
  // Back from Google with an account that has no record yet: after the two questions, Google goes straight on with it.
  const same = state?.same === true || params.get('problem') === 'no_record'

  useEffect(() => {
    // Back and forward of the browser lead away from the answer "I am younger".
    const leave = () => setYoung(false)
    // Back from Google can show this page as it was left, with a button that still works.
    const again = (e) => e.persisted && signIn.reset()
    window.addEventListener('popstate', leave)
    window.addEventListener('pageshow', again)
    return () => { window.removeEventListener('popstate', leave); window.removeEventListener('pageshow', again) }
  }, [])
  // The next question starts at its heading, for the keyboard and for screen readers.
  useEffect(() => {
    if (shown.current !== step) heading.current.focus({ preventScroll: true })
    shown.current = step
  }, [step])

  const address = (to) => ({ search: `?${new URLSearchParams({ ...(next && { next }), ...(to && { step: to }) })}` })
  // The steps are in the address, so that Back of the browser goes one step back.
  const open = (to, answer) => { signIn.reset(); navigate(address(to), { state: { ...answer, ...(same && to && { same }), steps: steps + 1 } }) }
  const back = () => { signIn.reset(); return steps ? navigate(-1) : navigate(address(step === 'keep' ? '1' : ''), { replace: true }) }
  // To the page before the first step. Whoever came straight here, or back from Google, has none on this site.
  const close = () => ((window.history.state?.idx ?? 0) > steps ? navigate(-steps - 1) : navigate('/pgs'))
  const answer = (yes) => { setAdult(yes); setYoung(!yes); open(yes ? '2' : '1', yes && { adult: true }) }
  const send = (user) => signIn.mutate({ user, ...(step === 'keep' ? { adult, consent: true, ...(same && { same }) } : { signIn: true }), returnTo: next })

  const busy = signIn.isPending || signIn.isSuccess
  const wrong = wrongOf(signIn.error, params.get('problem'))
  const lead = { start: 'signin.startText', age: 'signin.ageText', young: 'signin.youngText' }[step]
  const words = (
    <div key={step} className="enter-words">
      {wrong && (
        <p role="alert" className="enter-lead">
          {t(wrong)} {wrong === 'signin.blocked' && <Pane quiet to="/help">{t('foot.help')}</Pane>}
          {wrong === 'signin.noRecord' && !young && <Pane quiet busy={busy} onClick={() => send()}>{t('signin.other')}</Pane>}
        </p>
      )}
      {step === 'keep' ? <Facts /> : !wrong && <p className="enter-lead" role="status">{t(busy ? 'signin.goingText' : lead)}</p>}
    </div>
  )
  return (
    <Page title={t(HEADING[step])} className="">
      <section ref={box} className={`enter on-sky ${step}`}>
        {room && <YourPane light={LIGHT[busy ? 'going' : step]} room={room} />}
        <div className="enter-sky">
          <div className="enter-top">
            {step === 'start' ? <Link className="logo" to="/pgs">Amanat</Link> : (
              <>
                <button type="button" className="shut" aria-label={t('signin.back')} onClick={back}><Icon name="back" /></button>
                {step !== 'young' && <p>{t('signin.step', { n: step === 'keep' ? 2 : 1 })}</p>}
              </>
            )}
            <button type="button" className="shut enter-close" aria-label={t('common.close')} onClick={close}><Icon name="close" /></button>
          </div>
          <h1 ref={heading} tabIndex={-1} className={step === 'start' || step === 'age' ? 'text-answer' : ''}>{t(HEADING[step])}</h1>
          {!phone && words}
        </div>
        <div className="enter-water in-water">
          <div ref={column}>
            {phone && words}
            <div className="enter-act">
              {step === 'start' && (
                <>
                  <button type="button" className="btn" onClick={() => open('1')}>{t('signin.begin')}</button>
                  <Button className="btn2" busy={busy} onClick={() => (beenIn.get() ? send() : open('1'))}>{t('nav.signIn')}</Button>
                </>
              )}
              {step === 'age' && [true, false].map((yes) => (
                <button key={yes} type="button" className="btn2" aria-pressed={(yes && adult) || undefined} onClick={() => answer(yes)}>{t(yes ? 'signin.yes' : 'signin.no')}</button>
              ))}
              {step === 'young' && <Link className="btn" to="/pgs">{t('nav.find')}</Link>}
              {step === 'keep' && (
                <>
                  <p id="agree" role="status">{t(busy ? 'signin.going' : 'signin.agree')}</p>
                  <GoogleButton busy={busy} aria-describedby="agree" onClick={() => send()} />
                  <button type="button" className="btn2" onClick={close}>{t('signin.notNow')}</button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
      {me?.devSignIn && (step === 'start' || step === 'keep') && <div className="w pb-8"><DevSignIn users={['student1', 'student2', 'student3', 'owner1']} onPick={send} /></div>}
    </Page>
  )
}
