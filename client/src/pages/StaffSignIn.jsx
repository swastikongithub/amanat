import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { DevSignIn } from '../components/DevSignIn.jsx'
import { Page } from '../components/Page.jsx'
import { useSignIn } from '../lib/session.js'
import { PROBLEMS } from './SignIn.jsx'

export default function StaffSignIn() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const signIn = useSignIn()
  const problem = signIn.isError ? (signIn.error.code === 'google_off' ? 'google_off' : 'failed') : PROBLEMS[params.get('problem')]
  return (
    <Page title={t('staff.signin')}>
      <h1>{t('staff.signin')}</h1>
      <p className="lead mt-3">{t('staff.signinText')}</p>
      {problem && <p role="alert" className="bad mt-5">{t(`signin.${problem}`)}</p>}
      <Button className="btn mt-6" busy={signIn.isPending} onClick={() => signIn.mutate({ staff: true })}>{t('signin.google')}</Button>
      <DevSignIn users={['admin', 'reviewer', 'reviewer2']} onPick={(user) => signIn.mutate({ user, staff: true })} />
    </Page>
  )
}
