import { useTranslation } from 'react-i18next'
import { State } from './State.jsx'

// Says what failed and whose fault it is, what is kept, and always offers a way on.
export function Problem({ title, text, error, retry, ...state }) {
  const { t } = useTranslation()
  const offline = error?.status === 0
  return (
    <State role="alert" sky="Slate" {...state} title={offline ? t('common.offline') : title} text={[offline ? t('common.offlineText') : error?.status === 429 ? t('common.tooMany') : t('common.ourFault'), text].filter(Boolean).join(' ')}>
      <button type="button" className="btn" onClick={retry}>{t('common.tryAgain')}</button>
    </State>
  )
}
