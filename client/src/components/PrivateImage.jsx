import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'

// A link opens a file for 5 minutes, so ask for a new one a little before that.
export const useFileLink = (stay, file) => useQuery({
  queryKey: ['link', file.id], queryFn: () => api(`/stays/${stay}/files/${file.id}/link`), staleTime: 4 * 60_000, gcTime: 4 * 60_000,
})

export function PrivateImage({ stay, file, alt, className = 'pic' }) {
  const { t } = useTranslation()
  const { data, isError } = useFileLink(stay, file)
  if (isError) return <div className={`${className} grid place-items-center s`}>{t('photos.notShown')}</div>
  return data ? <img className={className} src={data.url} alt={alt} /> : <div className={className} />
}
