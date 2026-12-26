import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { HomeStage, StillScene, TRACK } from '../components/HomeStage.jsx'
import { Light } from '../components/Light.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { END, SCENES, TIMES } from '../lib/home.js'
import { textScale } from '../lib/measured.js'
import { savedList, useAllPgs } from '../lib/pgList.js'
import { useMe } from '../lib/session.js'
import { skyClass } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const upright = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)')
const useMedia = (query) => useSyncExternalStore((tell) => { query.addEventListener('change', tell); return () => query.removeEventListener('change', tell) }, () => query.matches)
// Words that move need room: in a very low window, or with very large text, the scenes stand below each other instead.
const tight = () => window.innerHeight < (upright.matches ? 600 : 640) || textScale() > 1.2
// Before the list is there, and without internet: as many sheets of glass as the area had when this was written. No name, and no number in words.
const NOBODY = Array.from({ length: 156 }, () => ({}))
const ASKED = [0, 3, 4, 5] // of the common questions on the Help page: is it free, who sees my files, no agreement, will you get the money

export default function Home() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const standing = useMedia(upright)
  // Decided once: the height of a phone changes while its address bar hides, and the page must not change with it.
  const [cramped] = useState(tight)
  const quiet = useMedia(reduced) || cramped
  const { data } = useAllPgs('', true)
  const list = data?.pgs
  const pgs = useMemo(() => (list?.length ? list : savedList.get()?.pgs ?? NOBODY), [list])
  const [track, words, amount, name, kinds] = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(null)]
  const [near, setNear] = useState(-1)
  // The last name stays until it has faded, so that no empty glass is left behind.
  const [named, setNamed] = useState(-1)
  const [moment, setMoment] = useState(0)
  const [paid, setPaid] = useState('')
  useTopSky(TIMES[0])

  const start = me?.user ? '/me' : '/signin'
  const lit = list?.length ? list.filter((pg) => pg.record?.cases).length : undefined
  const begin = <Link className="btn" to={start}>{t(me?.user ? 'home.open' : 'signin.begin')}</Link>
  const scene = (i, sky, inside) => (
    <section className={`home-scene ${skyClass(TIMES[sky])} home-${i}`} style={{ '--on': TIMES[sky].on, background: quiet ? TIMES[sky].above[0][1] : undefined }}>
      {quiet && <StillScene at={SCENES[i]} pgs={pgs} phone={standing} />}
      {inside}
    </section>
  )
  // One screen further, to the first explanation. With a key it is there at once: such a click has no `detail`.
  const onwards = (e) => window.scrollTo({ top: track.current.offsetTop + (SCENES[1] / END) * (track.current.offsetHeight - window.innerHeight), behavior: quiet || !e.detail ? 'auto' : 'smooth' })
  const mine = paid ? `₹${Number(paid).toLocaleString('en-IN')}` : '₹'
  const near_ = pgs[named]?.name && pgs[named]
  return (
    <Page title={t('home.short')} className="">
      <div ref={track} className={quiet ? 'home' : 'home moves'} style={quiet ? undefined : TRACK}>
        <div className="home-stage">
          {!quiet && <HomeStage {...{ track, words, amount, name, kinds, pgs, phone: standing }} onName={(i) => { setNear(i); if (i >= 0) setNamed(i) }} onMoment={setMoment} />}
          <div ref={words} className="home-words">
            {scene(0, 0, (
              <>
                <div className="home-say">
                  <h1>{t('home.title')}</h1>
                  <p>{t('home.text')}</p>
                  <div className="home-acts">
                    {begin}
                    <Pane quiet arrow="down" onClick={onwards}>{t('home.how')}</Pane>
                  </div>
                </div>
                <p className="home-low in-water">{lit === undefined ? '\u00a0' : t(lit ? 'home.some' : 'home.none', { count: list.length, lit })}</p>
              </>
            ))}
            {scene(1, 0, <div className="home-say"><h2>{t('home.money')}</h2><p>{t('home.moneyText')}</p></div>)}
            {scene(2, 1, (
              <div className="home-say">
                <h2>{t('home.yours')}</h2>
                <label className="fl" htmlFor="paid">{t('home.paid')}</label>
                <Money id="paid" size="question" maxLength={6} value={paid} onChange={(e) => setPaid(e.target.value.replace(/\D/g, ''))} aria-describedby="paid-note" />
                <p id="paid-note" className="s">{t('home.paidNote')}</p>
              </div>
            ))}
            {scene(3, 1, <div className="home-say"><h2>{t('home.word')}</h2><p>{t('home.wordText')}</p></div>)}
            {scene(4, 2, (
              <div className="home-say">
                <h2>{t('home.fills')}</h2>
                <ol className="home-moments">
                  {t('home.moments', { returnObjects: true }).map(([when, what], i) => <li key={when} className={quiet || i === moment ? 'now' : ''}><h3>{when}</h3><p>{what}</p></li>)}
                </ol>
              </div>
            ))}
            {scene(5, 2, <div className="home-say"><h2>{t('home.one')}</h2><p>{t('home.oneText')}</p><p className="home-note">{t('home.oneNote')}</p></div>)}
            {scene(6, 4, <div className="home-say"><h2>{t('home.morning')}</h2><p>{t(lit ? 'home.exampleMore' : 'home.example')}</p><div className="home-acts">{begin}<Link className="btn2" to="/pgs">{t('home.all')}</Link></div></div>)}
          </div>
          {!quiet && (
            <>
              <div ref={kinds} className="home-kinds in-water">{t('home.kinds', { returnObjects: true }).map((kind) => <span key={kind}>{kind}</span>)}</div>
              <b ref={amount} className="home-amount" style={{ fontSize: `${Math.min(44, 300 / mine.length)}px` }} aria-hidden="true">{mine}<i>{mine}</i></b>
              <div ref={name} className={near_ && near >= 0 ? 'home-name on in-water' : 'home-name in-water'} aria-hidden="true">{near_ && <Pane to={`/pgs/${near_.id}`} arrow="next" tabIndex={-1}>{near_.name}</Pane>}</div>
            </>
          )}
        </div>
      </div>
      <section className="w home-start">
        <h2>{t('home.start')}</h2>
        <ol>{t('home.steps', { returnObjects: true }).map(([what, how], i) => <li key={what}><Light size="score" fill={(i + 1) / 3} /><h3>{what}</h3><p>{how}</p></li>)}</ol>
        {begin}
      </section>
      <section className="w home-asked">
        <h2>{t('home.asked')}</h2>
        <dl>{ASKED.map((i) => t('help.faq', { returnObjects: true })[i]).map(({ q, a }) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
        <Pane quiet to="/help">{t('home.more')}</Pane>
      </section>
    </Page>
  )
}
