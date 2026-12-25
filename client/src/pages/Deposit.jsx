import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { DepositFirst } from '../components/DepositFirst.jsx'
import { Light } from '../components/Light.jsx'
import { LoadingDeposit } from '../components/Loading.jsx'
import { Message } from '../components/Message.jsx'
import { Night } from '../components/Night.jsx'
import { OtherRecords } from '../components/OtherRecords.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Row } from '../components/Row.jsx'
import { SaveRent } from '../components/SaveRent.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { useStudentPages } from '../components/StudentTabs.jsx'
import { Timeline } from '../components/Timeline.jsx'
import { WriteBox } from '../components/WriteBox.jsx'
import { todayInIndia } from '../lib/days.js'
import { inr } from '../lib/format.js'
import { moments } from '../lib/moments.js'
import { monthsOf, panesAt } from '../lib/months.js'
import { SECONDS, still } from '../lib/motion.js'
import { usePhone } from '../lib/phone.js'
import { placeOf } from '../lib/place.js'
import { useMyReviews } from '../lib/reviews.js'
import { useMe } from '../lib/session.js'
import { BY_DATE, pickSky } from '../lib/sky.js'
import { useStays } from '../lib/stays.js'
import { stored } from '../lib/stored.js'

const LIT = { done: 1, now: 0.5 }

// The records whose light has filled once, on this device. The money comes back only once.
const seenBack = stored('amanat.back', [])

// The one big moment: the page opens late and dark, and then every pane fills and the sky opens to morning. A tap skips it.
function useComesBack(stay, now) {
  const [part, setPart] = useState(() => (now === 6 && stay.case.owed > 0 && !still() && !seenBack.get().includes(stay.id) ? 'before' : 'over'))
  useEffect(() => {
    if (now === 6) seenBack.set((ids) => [...ids.filter((id) => id !== stay.id), stay.id].slice(-20))
  }, [])
  useEffect(() => {
    if (part === 'over') return
    // The dark is seen for a moment first. After the light has filled, everything has its usual speed again.
    const wait = setTimeout(() => setPart(part === 'before' ? 'fills' : 'over'), part === 'before' ? 350 : 1600)
    return () => clearTimeout(wait)
  }, [part])
  // A tap makes a sky that is opening faster. It goes on from where it is, and does not jump.
  const last = useRef(part)
  useLayoutEffect(() => {
    if (last.current === 'fills' && part === 'over') for (const sky of document.querySelectorAll('.dep .sky-still')) for (const a of sky.getAnimations()) a.currentTime *= SECONDS.slow / SECONDS.back
    last.current = part
  }, [part])
  return [part, () => setPart('over')]
}

function Dates({ title, steps, stay }) {
  const { t } = useTranslation()
  return (
    <section className="dep-part">
      <h2>{title}</h2>
      <ol className="dep-dates">
        {steps.map((s) => (
          <li key={s.title}>
            <Light fill={LIT[s.state] ?? 0} />
            <span className="dep-when">{s.when}</span>
            <p><b>{s.title}</b>{s.state && <span className="sr-only">, {t(`deposit.steps.${s.state}`)}</span>}</p>
            {s.text && <p className="dep-about">{s.text}</p>}
          </li>
        ))}
      </ol>
      <Pane className="mt-5" arrow="next" to={`/me/start?edit=${stay.id}`}>{t('deposit.change')}</Pane>
    </section>
  )
}

function Proof({ proof, checked }) {
  const { t } = useTranslation()
  return (
    <>
      <h2>{t('deposit.proof')}</h2>
      <ul className="dep-proof">
        {proof.map(({ key, title, value, to }) => <li key={key}><span>{title}</span>{value ? <b>{value}</b> : <Pane to={to} aria-label={t('deposit.addLabel', { name: title })}>{t('deposit.add')}</Pane>}</li>)}
      </ul>
      <p className="s mt-3">{t(checked ? 'deposit.checkers' : 'deposit.onlyYou')}</p>
    </>
  )
}

function Overview({ stay, user, rules }) {
  const { t } = useTranslation()
  const phone = usePhone()
  const [picked, setPicked] = useState(null)
  const [sheet, setSheet] = useState(null)
  const pages = useStudentPages()
  const main = useRef(null)
  const { data: all } = useStays()
  const { data: mine } = useMyReviews()
  const canReview = mine && !mine.reviews.some((r) => r.stay === stay.id)
  const today = todayInIndia()
  const { at: now, now: here, list, steps, next, proof } = moments(stay, today, t, user.reminders.refund && rules.daysBefore)
  const [back, skip] = useComesBack(stay, now)
  // Another deposit that is late stands before the dates of this one.
  const otherLate = all?.stays.some((s) => s.id !== stay.id && placeOf(s, today) === 5)
  // What a sheet saved can take away the button that opened it, just before the sheet closes or just after. The focus is then
  // inside the closed sheet or nowhere, and the keyboard goes on at the new button.
  const opened = useRef(false)
  useEffect(() => {
    if (sheet) opened.current = true
    else if (opened.current && document.activeElement.matches('body, dialog:not([open]), dialog:not([open]) *')) main.current?.focus({ preventScroll: true })
  }, [sheet, here.to])

  const at = phone ? now : picked ?? now
  const shown = back === 'before' ? 5 : at
  const panes = back === 'before' ? panesAt(stay, today, 6, 5) : panesAt(stay, today, now, at)
  const months = monthsOf(stay, today)
  const { owed, returned } = stay.case
  const label = now < 3 ? t('deposit.lights', { saved: months.filter((m) => m.saved).length, count: months.length }) 
    : !owed ? t('deposit.left.none') : returned > 0 ? t('deposit.share', { returned: inr(returned), owed: inr(owed) }) : t(now < 5 ? 'deposit.full' : 'deposit.clear')
  const night = <Proof proof={proof} checked={stay.verification.status !== 'none'} />
  return (
    <Page title={t('deposit.title')} className="">
      <DepositFirst
        name={phone ? stay.pg.name : t('deposit.with', { name: stay.pg.name })} big={at === now ? here.big : inr(stay.deposit)} days={at === 5 && now === 5} text={list[at].text} live={!phone}
        panes={panes} sky={pickSky(user.background, BY_DATE[shown])} label={at === now ? label : undefined}
        rise={`stay-${stay.id}`} slowly={back === 'fills'} onPointerDown={back === 'over' ? undefined : skip}
      >
        {!phone && <Timeline list={list} now={now} at={at} onChange={(to) => setPicked(to === now ? null : to)} />}
        {at !== now ? <Pane className="dep-today" onClick={() => { flushSync(() => setPicked(null)); main.current.focus({ preventScroll: true }) }}>{t('deposit.backToday')}</Pane>
          : here.to ? <Link ref={main} className="btn" to={here.to}>{here.button}</Link> : <button ref={main} type="button" className="btn" aria-haspopup="dialog" onClick={() => setSheet(here.sheet)}>{here.button}</button>}
      </DepositFirst>
      <div className="dep-page">
        <div>
          {next.length > 0 && (
            <section className="dep-part">
              <h2>{t('deposit.todo')}</h2>
              <ul className="mt-2">{next.map(({ key, title, text, to, sheet: opens }) => <Row key={key} to={to} title={title} text={text} {...(opens && { 'aria-haspopup': 'dialog', onClick: () => setSheet(opens) })} />)}</ul>
            </section>
          )}
          {otherLate && <OtherRecords stay={stay} />}
          <Dates title={t(now === 6 ? 'deposit.yours' : 'deposit.dates')} steps={steps} stay={stay} />
          {phone && <section className="dep-part">{night}</section>}
          {!otherLate && <OtherRecords stay={stay} />}
          {canReview && <WriteBox stay={stay} as="h2" className="dep-part" />}
          {phone && (
            <nav className="dep-part" aria-label={t('deposit.open')}>
              <h2>{t('deposit.open')}</h2>
              <ul className="mt-2">{pages.slice(1).map(([to, key]) => <Row key={to} to={to} title={t(`tabs.${key}`)} />)}</ul>
            </nav>
          )}
        </div>
        {!phone && <Night label={t('deposit.proof')}>{night}</Night>}
      </div>
      <SaveRent stay={stay} month={today.slice(0, 7)} open={sheet === 'rent'} onClose={() => setSheet(null)} />
      <Sheet title={t('refund.steps.demand')} open={sheet === 'ask'} onClose={() => setSheet(null)} wide><div className="mt-5"><Message stay={stay} type="demand" onSent={() => setSheet(null)} /></div></Sheet>
    </Page>
  )
}

// Nothing saved yet: one clear sheet of glass, and the way to begin.
function NoRecord({ user }) {
  const { t } = useTranslation()
  return (
    <Page title={t('deposit.title')} className="">
      <DepositFirst name={t('deposit.title')} big={t('deposit.none')} answer text={t('deposit.noneShort')} panes={null} sky={pickSky(user.background, 'Soft morning')}>
        <Link className="btn" to="/me/start">{t('deposit.start')}</Link>
      </DepositFirst>
      <div className="dep-page"><section className="dep-part"><h2>{t('deposit.noneTitle')}</h2><p className="mt-3 max-w-[38em]">{t('deposit.noneText')}</p></section></div>
    </Page>
  )
}

export default function Deposit() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  return (
    <StudentOnly title={t('deposit.title')} loading={<LoadingDeposit />}>
      {(user) => (
        <StayPage title={t('deposit.title')} failed={t('deposit.failed')} needsDeposit loading={<LoadingDeposit />} none={<NoRecord user={user} />}>
          {(stay) => <Overview key={stay.id} stay={stay} user={user} rules={me.rules} />}
        </StayPage>
      )}
    </StudentOnly>
  )
}
