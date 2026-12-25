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
import { usePhone } from '../lib/phone.js'
import { useMe, useSignIn } from '../lib/session.js'
import { LIGHT, PROBLEMS, nextOf, stepOf, wrongOf } from '../lib/signin.js'

// The staff sign-in says the same.
export { PROBLEMS }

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

export default function SignIn() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { data: me } = useMe()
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

  if (me?.user) return <Navigate to="/me" replace />

  const address = (to) => ({ search: `?${new URLSearchParams({ ...(next && { next }), ...(to && { step: to }) })}` })
  // The steps are in the address, so that Back of the browser goes one step back.
  const open = (to, answer) => { signIn.reset(); navigate(address(to), { state: { ...answer, steps: steps + 1 } }) }
  const back = () => { signIn.reset(); return steps ? navigate(-1) : navigate(address(step === 'keep' ? '1' : ''), { replace: true }) }
  // To the page before the first step. Whoever came straight here, or back from Google, has none on this site.
  const close = () => ((window.history.state?.idx ?? 0) > steps ? navigate(-steps - 1) : navigate('/pgs'))
  const answer = (yes) => { setAdult(yes); setYoung(!yes); open(yes ? '2' : '1', yes && { adult: true }) }
  const send = (user) => signIn.mutate({ user, ...(step === 'keep' ? { adult, consent: true } : { signIn: true }), returnTo: next })

  const busy = signIn.isPending || signIn.isSuccess
  const wrong = wrongOf(signIn.error, params.get('problem'))
  const lead = { start: 'signin.startText', age: 'signin.ageText', young: 'signin.youngText' }[step]
  const words = (
    <div key={step} className="enter-words">
      {wrong && (
        <p role="alert" className="enter-lead">
          {t(wrong)} {wrong === 'signin.blocked' && <Pane quiet to="/help">{t('foot.help')}</Pane>}
        </p>
      )}
      {step === 'keep' ? <Facts /> : !wrong && <p className="enter-lead">{t(lead)}</p>}
    </div>
  )
  return (
    <Page title={t(HEADING[step])} className="">
      <section ref={box} className={`enter on-sky ${step}`}>
        {room && <YourPane light={LIGHT[step]} room={room} />}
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
                  <Button className="btn2" busy={busy} onClick={() => send()}>{t('nav.signIn')}</Button>
                </>
              )}
              {step === 'age' && [true, false].map((yes) => (
                <button key={yes} type="button" className="btn2" aria-pressed={(yes && adult) || undefined} onClick={() => answer(yes)}>{t(yes ? 'signin.yes' : 'signin.no')}</button>
              ))}
              {step === 'young' && <Link className="btn" to="/pgs">{t('nav.find')}</Link>}
              {step === 'keep' && (
                <>
                  <p id="agree">{t('signin.agree')}</p>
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
