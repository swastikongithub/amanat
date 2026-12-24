import { useTranslation } from 'react-i18next'

export function UploadStatus({ upload, label }) {
  const { t } = useTranslation()
  const { progress, error, file, onlyPhotos } = upload
  if (progress) {
    return (
      <div className="mt-5">
        <div className="flex justify-between gap-4">
          <span>{label}</span>
          <span role="status">{progress.waiting ? t('upload.waiting') : t('upload.percent', { percent: progress.percent })}</span>
        </div>
        <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent}><i style={{ transform: `scaleX(${progress.percent / 100})` }} /></div>
        <p className="s mt-2">{t('upload.carryOn')}</p>
      </div>
    )
  }
  if (!error) return null
  const name = { name: file.name }
  const [title, text] = error.status === 413 ? [t('upload.tooBig', name), t('upload.tooBigText', { size: (file.size / 1024 / 1024).toFixed(1) })]
    : error.status === 415 ? [t('upload.wrongType', name), t(onlyPhotos ? 'upload.wrongPhoto' : 'upload.wrongTypeText')]
      : [t('upload.failed', name), t(error.status === 0 ? 'common.offlineSend' : error.status === 429 ? 'upload.tooMany' : 'upload.failedText')]
  return <div className="err mt-4" role="alert"><p className="font-semibold wrap-anywhere">{title}</p><p>{text}</p></div>
}
