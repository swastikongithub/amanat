import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LoadingDeposit } from '../components/Loading.jsx'
import { MovingSky } from '../components/MovingSky.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Message } from '../components/Message.jsx'
import { OtherRecords } from '../components/OtherRecords.jsx'
import { Row } from '../components/Row.jsx'
import { SaveRent } from '../components/SaveRent.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { WriteBox } from '../components/WriteBox.jsx'
import { useStudentPages } from '../components/StudentTabs.jsx'
import { todayInIndia } from '../lib/days.js'
import { inr } from '../lib/format.js'
import { moments } from '../lib/moments.js'
import { useMyReviews } from '../lib/reviews.js'
import { flatSky } from '../lib/skies.js'
import { BY_DATE, pickSky } from '../lib/sky.js'
import { useTopSky } from '../lib/top.js'

function Overview({ stay, user }) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState(null)
  const [sheet, setSheet] = useState(null)
  const pages = useStudentPages()
  const { data: mine } = useMyReviews()
  const canReview = mine && !mine.reviews.some((r) => r.stay === stay.id)
  const { at: now, list, steps, proof } = moments(stay, todayInIndia(), t)
  const at = picked ?? now
  const here = list[at]
  const sky = BY_DATE[at]
  const flat = flatSky(pickSky(user.background, sky))
  useTopSky(flat)

  const amount = inr(stay.deposit)
  return (
    <Page title={t('deposit.title')} className="">
      <section className="now on-sky">
        <div className="sky" aria-hidden="true" />
        <MovingSky sky={flat} ground="100%" />
        <div className="now-in">
          <div className="now-top">
            <h1 className="wrap-anywhere">{t('deposit.with', { name: stay.pg.name })}</h1>
            <Pane className="only-phone shrink-0" to="/me/proof">{t('deposit.saved')}</Pane>
          </div>
          <p className="cash" style={{ '--n': amount.length }}>{amount}</p>
          <div className="now-say" aria-live="polite"><h2>{here.title}</h2><p>{here.text}</p></div>
          <div className="now-act">
            {here.to && <Link className="btn" to={here.to}>{here.button}</Link>}
            {here.sheet && <button className="btn" onClick={() => setSheet(here.sheet)}>{here.button}</button>}
            {here.more && <Pane arrow="next" to={here.more.to}>{here.more.button}</Pane>}
          </div>
          <div className="now-rail">
            <div className="ends">
              <span className="font-semibold">{here.date}</span>
              {at === now ? <span><span className="roomy">{t(now === 6 ? 'deposit.behind' : 'deposit.ahead')}</span><span className="tight">{t(now === 6 ? 'deposit.behindShort' : 'deposit.aheadShort')}</span></span> : <Pane onClick={() => setPicked(null)}>{t('deposit.backToday')}</Pane>}
            </div>
            <div className="rail-box">
              <i />
              {list.map((_, i) => <span key={i} className={i === 4 ? 'tall-tick' : undefined} style={{ left: `${(i / 6) * 100}%` }} />)}
              <input className="rail" type="range" min={0} max={6} step={1} value={at} onChange={(e) => setPicked(Number(e.target.value))} aria-label={t('deposit.move')} aria-valuetext={`${here.date}, ${here.title}`} />
            </div>
          </div>
        </div>
      </section>
      <div className="w pt-14 pb-18">
        <OtherRecords stay={stay} />
        <div className="two">
          <section>
            <div className="flex min-h-12 items-center justify-between gap-4"><h2>{t('deposit.dates')}</h2><Pane arrow="next" to={`/me/start?edit=${stay.id}`}>{t('deposit.change')}</Pane></div>
            <ol className="mt-4">
              {steps.map((s) => (
                <li key={s.title} className="step">
                  <span className="when">{s.when}</span>
                  <div><p className="font-semibold">{s.title}</p>{s.text && <p className="s">{s.text}</p>}</div>
                  <span className={['now', 'late'].includes(s.state) ? 's font-semibold text-ink' : 's'}>{s.state && t(`deposit.steps.${s.state}`)}</span>
                </li>
              ))}
            </ol>
          </section>
          <aside>
            <div className="flex items-center justify-between gap-4"><h2>{t('deposit.saved')}</h2><Pane arrow="next" to="/me/proof">{t('deposit.addProof')}</Pane></div>
            <ul className="mt-4">{proof.map(([k, v]) => <li key={k} className="li flex items-baseline justify-between gap-4"><span>{k}</span><span className="s">{v}</span></li>)}</ul>
            <p className="s mt-2">{t(stay.verification.status === 'none' ? 'deposit.onlyYou' : 'deposit.checkers')}</p>
            <nav className="only-phone mt-8" aria-label={t('deposit.open')}>
              <h2>{t('deposit.open')}</h2>
              <ul className="mt-4">
                {pages.slice(1).map(([to, key]) => <Row key={to} to={to} title={t(`tabs.${key}`)} />)}
              </ul>
            </nav>
            {canReview && <WriteBox stay={stay} />}
          </aside>
        </div>
      </div>
      <SaveRent stay={stay} month={todayInIndia().slice(0, 7)} open={sheet === 'rent'} onClose={() => setSheet(null)} />
      <Sheet title={t('refund.steps.demand')} open={sheet === 'ask'} onClose={() => setSheet(null)} wide><div className="mt-5"><Message stay={stay} type="demand" onSent={() => setSheet(null)} /></div></Sheet>
    </Page>
  )
}

export default function Deposit() {
  const { t } = useTranslation()
  return (
    <StudentOnly title={t('deposit.title')} loading={<LoadingDeposit />}>
      {(user) => (
        <StayPage title={t('deposit.title')} failed={t('deposit.failed')} needsDeposit loading={<LoadingDeposit />}>
          {(stay) => <Overview key={stay.id} stay={stay} user={user} />}
        </StayPage>
      )}
    </StudentOnly>
  )
}
