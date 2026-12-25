import { useTranslation } from 'react-i18next'
import { useMe } from '../lib/session.js'
import { Pane } from './Pane.jsx'

// Shown only when the server says that the developer sign-in is on, which it never is on the live site.
export function DevSignIn({ users, onPick }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  if (!me?.devSignIn) return null
  return (
    <div className="mt-8">
      <p className="s">{t('signin.testUsers')}</p>
      <div className="mt-2 flex flex-wrap gap-2">{users.map((user) => <Pane key={user} onClick={() => onPick(user)}>{user}</Pane>)}</div>
    </div>
  )
}
