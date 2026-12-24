import { useMutationState } from '@tanstack/react-query'
import { Suspense, lazy, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, ScrollRestoration, createBrowserRouter, useLocation, useNavigate } from 'react-router'
import { Footer } from './components/Footer.jsx'
import { Header } from './components/Header.jsx'
import { LoadingDeposit } from './components/Loading.jsx'
import { Page } from './components/Page.jsx'
import { PhoneBar } from './components/PhoneBar.jsx'
import { Sky } from './components/Sky.jsx'
import { StudentTabs } from './components/StudentTabs.jsx'
import { todayInIndia } from './lib/days.js'
import { placeOf } from './lib/place.js'
import { chooseRecord, useRecord } from './lib/record.js'
import { useMe } from './lib/session.js'
import { SKIES, skyVars } from './lib/skies.js'
import { BY_DATE, looking, pickSky } from './lib/sky.js'
import { useStays } from './lib/stays.js'
import FindPg from './pages/FindPg.jsx'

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
    dock: !staff && !owner && !signin && !onePg && !start,
  }
}

function Loading() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  if (pathname === '/me') return <LoadingDeposit />
  return <Page title={t('common.loading')} className="w page min-h-svh"><div role="status" aria-label={t('common.loading')}><b className="sk h-10 w-60" /><b className="sk w-80 max-w-full" /></div></Page>
}

function Frame({ children }) {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const { data: me } = useMe()
  // Asked for together with the account, not after it. That saves a slow phone one round trip.
  const { data: stays, isError } = useStays({ enabled: pathname.startsWith('/me') && (!me || !!me.user) })
  const { signin, staff, student, owner, tabs, dock } = frame(pathname, me)
  // My deposit fills the first screen with its own sky. Other student pages have a strip behind the header.
  const stay = useRecord(stays?.stays)
  // An email leads to one record. Keep it open on the next pages, and let the student choose another one.
  const navigate = useNavigate()
  const asked = student && stays && new URLSearchParams(search).get('stay')
  useEffect(() => { if (asked) { chooseRecord(asked); navigate(pathname, { replace: true, preventScrollReset: true }) } }, [asked])
  const big = student && pathname === '/me' && (stays ? !!stay?.deposit : !isError)
  const strip = student && !big
  const looked = looking.use()
  const sky = (big && looked) || (stay ? BY_DATE[placeOf(stay, todayInIndia())] : 'Sky')
  const look = ['am', (signin || student) && 'airy', signin && 'join-on', strip && 'slimmed', big && 'on-page', dock && 'docked'].filter(Boolean).join(' ')
  const vars = signin ? skyVars(SKIES.Sky) : student ? { ...skyVars(pickSky(me?.user.background ?? { name: 'By date' }, sky)), '--slim': tabs ? '125px' : '72px' } : undefined
  return (
    <div className={look} style={vars}>
      {strip && <Sky slim />}
      <a className="btn skip" href="#main">{t('nav.skip')}</a>
      <Header staff={staff} owner={owner} />
      {tabs && <StudentTabs />}
      <Suspense fallback={<Loading />}>{children}</Suspense>
      {!signin && !staff && <Footer />}
      <Waiting />
      {dock && <PhoneBar />}
    </div>
  )
}

// Without internet, what someone saves waits here and is sent by itself later. Say so, or it looks stuck.
function Waiting() {
  const { t } = useTranslation()
  const waiting = useMutationState({ filters: { predicate: (m) => m.state.isPaused } })
  return <div role="status">{waiting.length > 0 && <div className="tray"><p className="w py-4">{t('common.waits')}</p></div>}</div>
}

function Crash() {
  const { t } = useTranslation()
  return (
    <Frame>
      <Page title={t('common.crash')} className="w pt-18 pb-18">
        <h1>{t('common.crash')}</h1>
        <p className="lead mt-3">{t('common.crashText')}</p>
        <button className="btn mt-8" onClick={() => window.location.reload()}>{t('common.reload')}</button>
      </Page>
    </Frame>
  )
}

const page = (load, props) => { const View = lazy(load); return <View {...props} /> }

// The three directions of the redesign, in development only.
const lab = import.meta.env.DEV ? [{ path: '/lab/*', element: <Suspense fallback={null}>{page(() => import('./lab/lab.jsx'))}</Suspense> }] : []

export const router = createBrowserRouter([...lab, {
  element: <Frame><Outlet /><ScrollRestoration /></Frame>,
  errorElement: <Crash />,
  children: [
    { path: '/', element: <Navigate to="/pgs" replace /> },
    { path: '/pgs', element: <FindPg /> },
    { path: '/pgs/new', element: page(() => import('./pages/AddPg.jsx')) },
    { path: '/pgs/:id', element: page(() => import('./pages/Pg.jsx')) },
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
    { path: '*', element: page(() => import('./pages/NotFound.jsx')) },
  ],
}])
