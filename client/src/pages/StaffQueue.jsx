import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { flagWords } from '../components/Check.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { api } from '../lib/api.js'

const KINDS = ['case', 'stay', 'review', 'report', 'words', 'claim', 'pg']
const PLACE = { case: '/staff/cases/', stay: '/staff/stays/', review: '/staff/reviews/', report: '/staff/reviews/', words: '/staff/words/', answer: '/staff/answers/', claim: '/staff/claims/' }

function Queue() {
  const { t } = useTranslation()
  const [kind, setKind] = useState('')
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['queue'], queryFn: () => api('/staff/check') })
  const waiting = (since) => {
    const hours = Math.floor((Date.now() - Date.parse(since)) / 3_600_000)
    return hours < 24 ? t('queue.hours', { count: Math.max(1, hours) }) : t('queue.days', { count: Math.floor(hours / 24) })
  }
  const items = data?.items ?? []
  const shown = items.filter((i) => !kind || i.kind === kind)
  return (
    <Page title={t('queue.title')}>
      <h1>{t('queue.title')}</h1>
      {isPending && <div role="status" aria-label={t('common.loading')} className="mt-8"><b className="sk h-5" /><b className="sk h-5" /><b className="sk h-5" /></div>}
      {error && <Problem title={t('queue.failed')} error={error} retry={refetch} />}
      {data && (
        <>
          <div className="tabs mt-4 border-b border-line" role="group" aria-label={t('queue.type')}>
            {['', ...KINDS].map((k) => <button key={k} className="tab" aria-pressed={k === kind} onClick={() => setKind(k)}>{t(`queue.kinds.${k || 'all'}`, { count: items.filter((i) => !k || i.kind === k).length })}</button>)}
          </div>
          {!shown.length ? <p className="lead mt-8">{t('queue.empty')}</p> : (
            <div className="wide-t" role="region" aria-label={t('queue.title')} tabIndex={0}>
              <table className="t mt-2">
                <thead><tr><th scope="col" className="w-34/100">{t('queue.what')}</th><th scope="col" className="w-17/100">{t('find.pg')}</th><th scope="col" className="w-13/100">{t('queue.waiting')}</th><th scope="col">{t('queue.first')}</th><td className="w-12/100" /></tr></thead>
                <tbody>
                  {shown.map((i) => {
                    const what = t(`queue.items.${i.what}`, { score: i.score?.toFixed(1) })
                    return (
                      <tr key={i.kind + i.id}>
                        <th scope="row">{what}</th>
                        <td className="wrap-anywhere">{i.pg}</td>
                        <td>{waiting(i.since)}</td>
                        <td>{flagWords(i.flags, t)}</td>
                        <td className="text-right"><Link className="lnk -my-2.25" to={i.kind === 'pg' ? '/staff/pgs' : (PLACE[i.what] ?? PLACE[i.kind]) + i.id} aria-label={t('queue.checkLabel', { what, pg: i.pg })}>{t('queue.check')}</Link></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Page>
  )
}

export default function StaffQueue() {
  const { t } = useTranslation()
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Queue /></StaffOnly>
}
