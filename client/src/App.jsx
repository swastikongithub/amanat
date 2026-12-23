import { Suspense, lazy } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, ScrollRestoration, createBrowserRouter, useLocation } from 'react-router'
import { Footer } from './components/Footer.jsx'
import { Header } from './components/Header.jsx'
import { Page } from './components/Page.jsx'
import { PhoneBar } from './components/PhoneBar.jsx'
import { SKIES, skyVars } from './lib/skies.js'
import FindPg from './pages/FindPg.jsx'

// Which parts of the frame a page has. The rules come from the design.
function frame(pathname) {
  const signin = pathname === '/signin'
  const staff = pathname.startsWith('/staff')
  const onePg = /^\/pgs\/(?!new$)[^/]+$/.test(pathname)
  return { signin, staff, dock: !staff && !signin && !onePg }
}

function Loading() {
  const { t } = useTranslation()
  return <Page title={t('common.loading')}><div role="status" aria-label={t('common.loading')}><b className="sk h-10 w-60" /><b className="sk w-80 max-w-full" /></div></Page>
}

function Frame({ children }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { signin, staff, dock } = frame(pathname)

  return (
    <div className={['am', signin && 'airy join-on', dock && 'docked'].filter(Boolean).join(' ')} style={signin ? skyVars(SKIES.Sky) : undefined}>
      <a className="btn skip" href="#main">{t('nav.skip')}</a>
      <Header staff={staff} />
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

const page = (load) => { const View = lazy(load); return <View /> }

export const router = createBrowserRouter([{
  element: <Frame><Outlet /><ScrollRestoration /></Frame>,
  errorElement: <Crash />,
  children: [
    { path: '/', element: <Navigate to="/pgs" replace /> },
    { path: '/pgs', element: <FindPg /> },
    { path: '/pgs/new', element: page(() => import('./pages/AddPg.jsx')) },
    { path: '/pgs/:id', element: page(() => import('./pages/Pg.jsx')) },
    { path: '/compare', element: page(() => import('./pages/Compare.jsx')) },
    { path: '/signin', element: page(() => import('./pages/SignIn.jsx')) },
    { path: '/how', element: page(() => import('./pages/How.jsx')) },
    { path: '/help', element: page(() => import('./pages/Help.jsx')) },
    { path: '/privacy', element: page(() => import('./pages/Legal.jsx')) },
    { path: '/staff', element: <Navigate to="/staff/pgs" replace /> },
    { path: '/staff/signin', element: page(() => import('./pages/StaffSignIn.jsx')) },
    { path: '/staff/pgs', element: page(() => import('./pages/StaffPgs.jsx')) },
    { path: '*', element: page(() => import('./pages/NotFound.jsx')) },
  ],
}])
