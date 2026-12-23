import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Icon } from '../components/Icon.jsx'
import { Page } from '../components/Page.jsx'
import { hasCounts } from '../components/PgRecord.jsx'
import { Problem } from '../components/Problem.jsx'
import { RecordBar, RecordLegend } from '../components/Record.jsx'
import { LoadingPage } from '../components/StudentOnly.jsx'
import { api } from '../lib/api.js'
import NotFound from './NotFound.jsx'

export default function Owner() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['owner', id], queryFn: () => api(`/operators/${id}`) })
  if (isPending) return <LoadingPage title={t('owner.loading')} />
  if (error?.status === 404) return <NotFound />
  if (error) return <Page title={t('owner.failed')}><Problem title={t('owner.failed')} error={error} retry={refetch} /></Page>
  const { operator: o } = data
  const { record } = o
  const renamed = o.pgs.filter((p) => p.earlierNames.length)
  return (
    <Page title={o.name} className="w pt-4 pb-18">
      <Link className="lnk back" to="/pgs"><Icon name="back" /><span>{t('pg.back')}</span></Link>
      <h1 className="mt-2 wrap-anywhere">{o.name}</h1>
      <p className="mt-2">{t('owner.runs', { count: o.pgs.length })}</p>
      <div className="two mt-10">
        <div>
          <section className="sec">
            <h2>{t('owner.title')}</h2>
            {hasCounts(record) ? (
              <>
                <p className="lead mt-3">{t('owner.lead', { full: record.full, cases: record.cases, count: o.pgs.length })}</p>
                <div className="mt-6"><RecordBar record={record} big /></div>
                <RecordLegend record={record} />
                <p className="mt-6">{record.rating != null ? t(record.tier === 'early' ? 'owner.early' : 'owner.rating', { rating: record.rating.toFixed(1) }) : t('record.noRating')}</p>
              </>
            ) : <p className="lead mt-3">{t(record.tier === 'few' ? 'record.few' : 'owner.none')}</p>}
            <Link className="lnk mt-3" to="/how">{t('pg.method')}</Link>
          </section>
          <section className="sec">
            <h2>{t('owner.pgs')}</h2>
            <ul className="mt-4 border-b border-line">
              {o.pgs.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-5">
                  <div><h3 className="text-[21px] leading-7 wrap-anywhere">{p.name}</h3><p className="s">{t(`type.${p.type}`)}, {p.area}</p></div>
                  <div className="flex items-center gap-6">
                    <span>{hasCounts(p.record) ? t('find.back', { full: p.record.full, count: p.record.cases }) : t(p.record.tier === 'few' ? 'find.few' : 'find.noRecords')}</span>
                    <Link className="btn2" to={`/pgs/${p.id}`} aria-label={t('owner.openLabel', { name: p.name })}>{t('owner.open')}</Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="side">
          {o.replies?.told > 0 && <dl className="kv mb-6"><dt>{t('owner.replies')}</dt><dd>{t('compare.of', { full: o.replies.replied, count: o.replies.told })}</dd></dl>}
          <h2 className="h">{t('owner.earlier')}</h2>
          {o.earlierNames.length > 0 && <p className="mt-1">{t('owner.wasCalled', { name: o.name, names: o.earlierNames.join(', ') })}</p>}
          {renamed.map((p) => <p key={p.id} className="mt-1">{t('owner.wasCalled', { name: p.name, names: p.earlierNames.join(', ') })}</p>)}
          <p className="mt-1">{t(o.earlierNames.length || renamed.length ? 'owner.oldCount' : 'owner.noEarlier')}</p>
        </aside>
      </div>
    </Page>
  )
}
