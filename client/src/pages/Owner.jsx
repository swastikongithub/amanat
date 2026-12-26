import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Problem } from '../components/Problem.jsx'
import { RecordCounts, hasCounts } from '../components/Record.jsx'
import { Row } from '../components/Row.jsx'
import { LoadingPage, useLoading } from '../components/Loading.jsx'
import { api } from '../lib/api.js'
import { aboutOf } from '../lib/facts.js'
import NotFound from './NotFound.jsx'

export default function Owner() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['owner', id], queryFn: () => api(`/operators/${id}`) })
  if (useLoading(isPending)) return <LoadingPage title={t('owner.loading')} />
  if (error?.status === 404) return <NotFound />
  if (!data) return <Page title={t('owner.failed')}><Problem as="h1" title={t('owner.failed')} error={error} retry={refetch} /></Page>
  const { operator: o } = data
  const { record } = o
  const renamed = [o, ...o.pgs].filter((one) => one.earlierNames.length)
  return (
    <Page title={o.name} className="w pt-4 pb-18">
      <Pane quiet arrow="back" to="/pgs">{t('pg.back')}</Pane>
      <h1 className="mt-2 wrap-anywhere">{o.name}</h1>
      <p className="mt-2">{t('owner.runs', { count: o.pgs.length })}</p>
      <div className="two mt-10">
        <div>
          <section className="sec">
            <h2>{t('owner.title')}</h2>
            {hasCounts(record) ? (
              <>
                <p className="lead mt-3">{t('owner.lead', { full: record.full, cases: record.cases, count: o.pgs.length })}</p>
                <RecordCounts className="mt-6 max-w-110" record={record} />
                <p className="mt-6">{record.rating != null ? t(record.tier === 'early' ? 'owner.early' : 'owner.rating', { rating: record.rating.toFixed(1) }) : t('record.noRating')}</p>
              </>
            ) : <p className="lead mt-3">{t(record.tier === 'few' ? 'record.few' : 'owner.none')}</p>}
            {o.replies?.told > 0 && <p className="mt-3">{t('owner.replies', { full: o.replies.replied, count: o.replies.told })}</p>}
            <Pane className="mt-5" arrow="next" to="/how">{t('pg.method')}</Pane>
          </section>
          <section className="sec">
            <h2>{t('owner.pgs')}</h2>
            <ul className="long-end mt-2">
              {o.pgs.map((p) => (
                <Row
                  key={p.id} to={`/pgs/${p.id}`} title={p.name} text={aboutOf(t, p)}
                  end={<span>{hasCounts(p.record) ? t('find.back', { full: p.record.full, count: p.record.cases }) : t(p.record.tier === 'few' ? 'find.few' : 'find.noRecords')}</span>}
                />
              ))}
            </ul>
            {!renamed.length && <p className="s mt-4">{t('owner.noEarlier')}</p>}
          </section>
        </div>
        {renamed.length > 0 && (
          <Night label={t('owner.earlier')}>
            <h2 className="text-part">{t('owner.earlier')}</h2>
            {renamed.map((one) => <p key={one.id} className="mt-2 wrap-anywhere">{t('owner.wasCalled', { name: one.name, names: one.earlierNames.join(', ') })}</p>)}
            <p className="s mt-4">{t('owner.oldCount')}</p>
          </Night>
        )}
      </div>
    </Page>
  )
}
