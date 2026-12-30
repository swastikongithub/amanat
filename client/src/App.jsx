import { Suspense, lazy, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, ScrollRestoration, createBrowserRouter, useLocation, useNavigate } from 'react-router'
import { Footer } from './components/Footer.jsx'
import { Header } from './components/Header.jsx'
import { LoadingDeposit, Shapes } from './components/Loading.jsx'
import { Page } from './components/Page.jsx'
import { PhoneBar } from './components/PhoneBar.jsx'
import { State } from './components/State.jsx'
import { StudentTabs } from './components/StudentTabs.jsx'
import { Toast } from './components/Toast.jsx'
import { Tour } from './components/Tour.jsx'
import { laterWords } from './lib/i18n.js'
import { chooseRecord } from './lib/record.js'
import { useMe } from './lib/session.js'
import { SKIES, cssSky, isLight, readable } from './lib/skies.js'
import { useStays } from './lib/stays.js'
import { useSkyOnTop, useTopSky } from './lib/top.js'
import FindPg from './pages/FindPg.jsx'
import Pg from './pages/Pg.jsx'

// Which parts of the frame a page has. The rules come from the design.
function frame(pathname, me) {
  const signin = pathname === '/signin'
  const staff = pathname.startsWith('/staff')
  const owner = /^\/owner(\/|$)/.test(pathname)
  // Until we know who this is, a student page already looks like one. A visitor goes on to sign in.
  const student = pathname.startsWith('/me') && (!me || !!me.user)
  const start = pathname === '/me/start'
  const onePg = /^\/pgs\/(?!new$)[^/]+$/.test(pathname)
  return {
    signin, staff, student, owner,
    tabs: student && !start && pathname !== '/me/settings',
    // Swastik, 26 December 2026: no bar over the landing page.
    dock: pathname !== '/' && !staff && !owner && !signin && !onePg && !start,
  }
}

// The sky of the sign-in, for the moment until its code is there.
const evening = readable(SKIES.Dusk, 0.72)
function Evening() {
  const { t } = useTranslation()
  useTopSky(evening)
  return <Page title={t('common.loading')} className=""><div className="min-h-svh" style={{ background: cssSky(evening, 0.76) }} /></Page>
}

function Loading() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  if (pathname === '/me') return <LoadingDeposit />
  if (pathname === '/signin') return <Evening />
  return <Page title={t('common.loading')} className="w page min-h-svh"><Shapes><b className="sk h-10 w-60" /><b className="sk w-80 max-w-full" /></Shapes></Page>
}

function Frame({ children }) {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const { data: me } = useMe()
  // Asked for together with the account, not after it. That saves a slow phone one round trip.
  const { data: stays } = useStays({ enabled: pathname.startsWith('/me') && (!me || !!me.user) })
  const { signin, staff, student, owner, tabs, dock } = frame(pathname, me)
  // An email leads to one record. Keep it open on the next pages, and let the student choose another one.
  const navigate = useNavigate()
  const asked = student && stays && new URLSearchParams(search).get('stay')
  useEffect(() => { if (asked) { chooseRecord(asked); navigate(pathname, { replace: true, preventScrollReset: true }) } }, [asked])
  const sky = useSkyOnTop()
  const top = sky?.above[0][1] ?? '#FFFFFF'
  useEffect(() => { document.querySelector('meta[name=theme-color]').content = top }, [top])
  return (
    <div className={['am', sky && 'airy', sky && isLight(sky) && 'light-sky', dock && 'docked'].filter(Boolean).join(' ')} style={sky ? { '--on': sky.on, '--sky': cssSky(sky) } : undefined}>
      <a className="btn skip" href="#main">{t('nav.skip')}</a>
      <Header staff={staff} owner={owner} />
      {tabs && <StudentTabs />}
      {me?.user && (pathname === '/me' || pathname === '/pgs') && <Tour me={me} at={pathname} />}
      <Suspense fallback={<Loading />}>{children}</Suspense>
      {!signin && !staff && <Footer />}
      <Toast />
      {dock && <PhoneBar />}
    </div>
  )
}

function Crash() {
  const { t } = useTranslation()
  // Without internet, a page that was never opened cannot load its code. That is nobody's fault.
  const [title, text] = navigator.onLine ? ['common.crash', 'common.crashText'] : ['common.offline', 'common.offlineSend']
  return (
    <Frame>
      <Page title={t(title)}>
        <State as="h1" sky="Slate" title={t(title)} text={t(text)}><button className="btn" onClick={() => window.location.reload()}>{t('common.reload')}</button></State>
      </Page>
    </Frame>
  )
}

// The code of a page and its words are asked for at the same moment.
const page = (load, props) => { const View = lazy(() => Promise.all([load(), laterWords()]).then(([view]) => view)); return <View {...props} /> }

export const router = createBrowserRouter([{
  element: <Frame><Outlet /><ScrollRestoration /></Frame>,
  errorElement: <Crash />,
  children: [
    { path: '/', element: page(() => import('./pages/Home.jsx')) },
    { path: '/pgs', element: <FindPg /> },
    { path: '/pgs/new', element: page(() => import('./pages/AddPg.jsx')) },
    // Most links from WhatsApp lead here, so its code comes with the first file. It shares nearly all of it with Find a PG.
    { path: '/pgs/:id', element: <Pg /> },
    { path: '/pgs/:id/review', element: page(() => import('./pages/WriteReview.jsx')) },
    { path: '/owners/:id', element: page(() => import('./pages/Owner.jsx')) },
    { path: '/owners', element: page(() => import('./pages/Claim.jsx')) },
    { path: '/owner', element: page(() => import('./pages/MyPg.jsx')) },
    { path: '/owner/cases/:id', element: page(() => import('./pages/OwnerCase.jsx')) },
    { path: '/compare', element: page(() => import('./pages/Compare.jsx')) },
    { path: '/signin', element: page(() => import('./pages/SignIn.jsx')) },
    { path: '/me', element: page(() => import('./pages/Deposit.jsx')) },
    { path: '/me/start', element: page(() => import('./pages/Start.jsx')) },
    { path: '/me/rent', element: page(() => import('./pages/Rent.jsx')) },
    { path: '/me/proof', element: page(() => import('./pages/Proof.jsx')) },
    { path: '/me/photos', element: page(() => import('./pages/Photos.jsx')) },
    { path: '/me/leaving', element: page(() => import('./pages/Leaving.jsx')) },
    { path: '/me/last-day', element: page(() => import('./pages/LastDay.jsx')) },
    { path: '/me/refund', element: page(() => import('./pages/Refund.jsx')) },
    { path: '/me/case-file', element: page(() => import('./pages/CaseFile.jsx')) },
    { path: '/me/share', element: page(() => import('./pages/Share.jsx')) },
    { path: '/me/reviews', element: page(() => import('./pages/MyReviews.jsx')) },
    { path: '/me/settings', element: page(() => import('./pages/Settings.jsx')) },
    { path: '/how', element: page(() => import('./pages/How.jsx')) },
    { path: '/help', element: page(() => import('./pages/Help.jsx')) },
    { path: '/privacy', element: page(() => import('./pages/Legal.jsx')) },
    { path: '/staff', element: page(() => import('./pages/StaffQueue.jsx')) },
    { path: '/staff/cases/:id', element: page(() => import('./pages/StaffCase.jsx')) },
    { path: '/staff/stays/:id', element: page(() => import('./pages/StaffStay.jsx')) },
    { path: '/staff/reviews/:id', element: page(() => import('./pages/StaffReview.jsx')) },
    { path: '/staff/claims/:id', element: page(() => import('./pages/StaffClaim.jsx')) },
    { path: '/staff/words/:id', element: page(() => import('./pages/StaffWords.jsx'), { kind: 'words' }) },
    { path: '/staff/answers/:id', element: page(() => import('./pages/StaffWords.jsx'), { kind: 'answers' }) },
    { path: '/staff/log', element: page(() => import('./pages/StaffLog.jsx')) },
    { path: '/staff/signin', element: page(() => import('./pages/StaffSignIn.jsx')) },
    { path: '/staff/pgs', element: page(() => import('./pages/StaffPgs.jsx')) },
    { path: '/staff/messages', element: page(() => import('./pages/StaffMessages.jsx')) },
    // All shared parts with all their states. The live build leaves this out, see vite.config.js.
    ...(__PARTS__ ? [{ path: '/parts', element: page(() => import('./pages/Parts.jsx')) }] : []),
    { path: '*', element: page(() => import('./pages/NotFound.jsx')) },
  ],
}])
