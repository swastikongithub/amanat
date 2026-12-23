import { useTranslation } from 'react-i18next'
import { useMe } from '../lib/session.js'

// Shown only when the server says that the developer sign-in is on, which it never is on the live site.
export function DevSignIn({ users, onPick }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  if (!me?.devSignIn) return null
  return (
    <div className="note mt-6">
      <p className="font-semibold">{t('signin.testUsers')}</p>
      <div className="flex flex-wrap gap-x-6">
        {users.map((user) => <button key={user} type="button" className="lnk" onClick={() => onPick(user)}>{user}</button>)}
      </div>
    </div>
  )
}
