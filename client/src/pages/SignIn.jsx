import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { DevSignIn } from '../components/DevSignIn.jsx'
import { Page } from '../components/Page.jsx'
import { useSignIn } from '../lib/session.js'

// What the server puts in the address when signing in did not work, and what we say about it.
export const PROBLEMS = { expired: 'expired', cancelled: 'cancelled', google: 'failedGoogle', blocked: 'blocked', not_staff: 'not_staff' }

export default function SignIn() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const [adult, setAdult] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [asked, setAsked] = useState(false)
  const [young, setYoung] = useState(false)
  const signIn = useSignIn()

  const go = (user) => {
    setAsked(true)
    if (adult && agreed) signIn.mutate({ user, adult, consent: agreed, returnTo: params.get('next') ?? undefined })
  }
  const problem = asked && !(adult && agreed) ? 'tickBoth'
    : signIn.isError ? (signIn.error.code === 'google_off' ? 'google_off' : 'failed')
      : !asked && PROBLEMS[params.get('problem')]

  return (
    <Page title={t('signin.title')} className="w page col">
      <h1>{t('signin.title')}</h1>
      <p className="lead mt-3">{t('signin.lead')}</p>
      {young ? (
        <>
          <div role="status" className="note mt-6">
            <p className="font-semibold">{t('signin.young')}</p>
            <p className="mt-1">{t('signin.youngText')}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link className="btn2" to="/pgs">{t('nav.find')}</Link>
            <button className="lnk" onClick={() => setYoung(false)}>{t('signin.notYoung')}</button>
          </div>
        </>
      ) : (
        <>
          {problem && <p role="alert" className="bad mt-5">{t(`signin.${problem}`)}</p>}
          <div className="mt-5">
            <label className="tick"><input className="ck" type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /><span>{t('signin.adult')}</span></label>
            <label className="tick"><input className="ck" type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>{t('signin.agree')}</span></label>
          </div>
          <Button className="btn mt-5" busy={signIn.isPending} onClick={() => go()}>{t('signin.google')}</Button>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <Link className="lnk" to="/privacy">{t('signin.read')}</Link>
            <button className="lnk" onClick={() => setYoung(true)}>{t('signin.under')}</button>
          </div>
          <DevSignIn users={['student1', 'student2', 'student3', 'owner1']} onPick={go} />
        </>
      )}
      <section className="mt-10 border-t border-line pt-8">
        <h2 className="text-part">{t('signin.take')}</h2><p className="mt-1">{t('signin.takeText')}</p>
        <h2 className="text-part mt-4">{t('signin.see')}</h2><p className="mt-1">{t('signin.seeText')}</p>
      </section>
    </Page>
  )
}
