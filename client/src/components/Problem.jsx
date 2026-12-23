import { useTranslation } from 'react-i18next'

// Says what failed and whose fault it is, and always offers a way on.
export function Problem({ title, text, error, retry }) {
  const { t } = useTranslation()
  const offline = error?.status === 0
  return (
    <div role="alert" className="py-12">
      <h2>{offline ? t('common.offline') : title}</h2>
      <p className="mt-3">{offline ? t('common.offlineText') : error?.status === 429 ? t('common.tooMany') : text ?? t('common.ourFault')}</p>
      <button className="btn mt-5" onClick={retry}>{t('common.tryAgain')}</button>
    </div>
  )
}
