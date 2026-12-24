import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button.jsx'
import { Lines, Shapes } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { api } from '../lib/api.js'

const when = (at) => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })

function Log() {
  const { t } = useTranslation()
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['staff', 'log'], initialPageParam: '', queryFn: ({ pageParam }) => api(`/staff/log${pageParam && `?before=${encodeURIComponent(pageParam)}`}`), getNextPageParam: (last) => (last.more ? last.lines.at(-1).at : undefined),
  })
  const what = (l) => {
    const message = l.action.endsWith('_message')
    const detail = l.action === 'opened_file' ? t(`proof.types.${l.detail}`) : l.action === 'changed_status' ? t(`staff.statuses.${l.detail}`) : message ? t(`templates.names.${l.detail}`) : l.detail
    return t(`log.actions.${l.action}`, { about: message ? t(`templates.types.${l.about}`) : l.about, detail })
  }
  return (
    <Page title={t('log.title')}>
      <h1>{t('log.title')}</h1>
      <p className="lead mt-3">{t('log.lead')}</p>
      {isPending && <Shapes className="mt-8"><Lines /></Shapes>}
      {error && !data && <Problem small title={t('log.failed')} error={error} retry={refetch} />}
      {data?.pages[0].lines.length === 0 && <p className="mt-8">{t('log.empty')}</p>}
      {data?.pages[0].lines.length > 0 && (
        <div className="wide-t" role="region" aria-label={t('log.title')} tabIndex={0}>
          <table className="t mt-8">
            <thead><tr><th scope="col" className="w-22/100">{t('log.when')}</th><th scope="col" className="w-18/100">{t('log.who')}</th><th scope="col">{t('log.what')}</th></tr></thead>
            <tbody>{data.pages.flatMap((p) => p.lines).map((l) => <tr key={l.id}><td>{when(l.at)}</td><td>{l.who ?? t('log.gone')}<span className="s block">{t(`log.roles.${l.role}`)}</span></td><td className="wrap-anywhere">{what(l)}{l.reason && <span className="s block">{t('log.reason', { reason: ['stay', 'case', 'owner'].includes(l.reason) ? t(`looks.why.${l.reason}`) : l.reason })}</span>}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {hasNextPage && <Button className="btn2 mt-6" busy={isFetchingNextPage} onClick={() => fetchNextPage()}>{t('log.older')}</Button>}
    </Page>
  )
}

export default function StaffLog() {
  const { t } = useTranslation()
  return <StaffOnly title={t('log.title')} roles={['admin']}><Log /></StaffOnly>
}
