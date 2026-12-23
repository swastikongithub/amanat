import { Suspense, lazy } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, ScrollRestoration, createBrowserRouter, useLocation } from 'react-router'
import { Footer } from './components/Footer.jsx'
import { Header } from './components/Header.jsx'
import { Page } from './components/Page.jsx'
import { PhoneBar } from './components/PhoneBar.jsx'
import { Sky } from './components/Sky.jsx'
import { StudentTabs } from './components/StudentTabs.jsx'
import { todayInIndia } from './lib/days.js'
import { placeOf } from './lib/place.js'
import { useMe } from './lib/session.js'
import { SKIES, skyVars } from './lib/skies.js'
import { BY_DATE, looking, pickSky } from './lib/sky.js'
import { useStays } from './lib/stays.js'
import FindPg from './pages/FindPg.jsx'

// Which parts of the frame a page has. The rules come from the design.
function frame(pathname, user) {
  const signin = pathname === '/signin'
  const staff = pathname.startsWith('/staff')
  const owner = /^\/owner(\/|$)/.test(pathname)
  const student = !!user && pathname.startsWith('/me')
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
  return <Page title={t('common.loading')}><div role="status" aria-label={t('common.loading')}><b className="sk h-10 w-60" /><b className="sk w-80 max-w-full" /></div></Page>
}

function Frame({ children }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { data: me } = useMe()
  const { data: stays } = useStays({ enabled: !!me?.user && pathname.startsWith('/me') })
  const { signin, staff, student, owner, tabs, dock } = frame(pathname, me?.user)
  // My deposit fills the first screen with its own sky. Other student pages have a strip behind the header.
  const stay = stays?.stays[0]
  const big = student && pathname === '/me' && !!stay?.deposit
  const strip = student && !big
  const looked = looking.use()
  const sky = (big && looked) || (stay ? BY_DATE[placeOf(stay, todayInIndia())] : 'Sky')
  const look = ['am', (signin || student) && 'airy', signin && 'join-on', strip && 'slimmed', big && 'on-page', dock && 'docked'].filter(Boolean).join(' ')
  const vars = signin ? skyVars(SKIES.Sky) : student ? { ...skyVars(pickSky(me.user.background, sky)), '--slim': tabs ? '125px' : '72px' } : undefined
  return (
    <div className={look} style={vars}>
      {strip && <Sky slim />}
      <a className="btn skip" href="#main">{t('nav.skip')}</a>
      <Header staff={staff} owner={owner} />
      {tabs && <StudentTabs />}
      <Suspense fallback={<Loading />}>{children}</Suspense>
      {!signin && !staff && <Footer />}
      {dock && <PhoneBar />}
    </div>
  )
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

export const router = createBrowserRouter([{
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
