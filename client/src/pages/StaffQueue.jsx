import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { flagWords } from '../components/Check.jsx'
import { Choices } from '../components/Field.jsx'
import { Lines, Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { Row } from '../components/Row.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { api } from '../lib/api.js'

const KINDS = ['case', 'stay', 'review', 'report', 'words', 'claim', 'pg']
const PLACE = { case: '/staff/cases/', stay: '/staff/stays/', review: '/staff/reviews/', report: '/staff/reviews/', words: '/staff/words/', answer: '/staff/answers/', claim: '/staff/claims/' }

function Queue() {
  const { t } = useTranslation()
  const [kind, setKind] = useState('')
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['queue'], queryFn: () => api('/staff/check') })
  const pending = useLoading(isPending)
  const waiting = ({ pg, since }) => {
    const hours = Math.floor((Date.now() - Date.parse(since)) / 3_600_000)
    return hours < 24 ? t('queue.hours', { pg, count: Math.max(1, hours) }) : t('queue.days', { pg, count: Math.floor(hours / 24) })
  }
  const items = data?.items ?? []
  const many = (k) => items.filter((i) => !k || i.kind === k).length
  const kinds = KINDS.filter(many)
  // The last one of a kind may have been decided by someone else meanwhile.
  const at = kinds.includes(kind) ? kind : ''
  return (
    <Page title={t('queue.title')}>
      <h1>{!pending && items.length ? t('queue.some', { n: items.length }) : t('queue.title')}</h1>
      {pending && <Shapes className="mt-8"><Lines /></Shapes>}
      {error && !data && <Problem small title={t('queue.failed')} error={error} retry={refetch} />}
      {!pending && data && (
        <>
          {kinds.length > 1 && <Choices className="mt-5" quiet label={t('queue.type')} value={at} onChange={setKind} options={['', ...kinds].map((k) => [k, t(`queue.kinds.${k || 'all'}`, { count: many(k) })])} />}
          {!items.length ? <p className="lead mt-3">{t('queue.empty')}</p> : (
            <ul className="long-end mt-4">
              {items.filter((i) => !at || i.kind === at).map((i) => (
                <Row
                  key={i.kind + i.id} to={i.kind === 'pg' ? '/staff/pgs' : (PLACE[i.what] ?? PLACE[i.kind]) + i.id}
                  title={t(`queue.items.${i.what}`, { score: i.score?.toFixed(1) })} text={waiting(i)} end={<span>{i.flags.length > 0 && flagWords(i.flags, t)}</span>}
                />
              ))}
            </ul>
          )}
          <p className="s mt-5">{t('queue.links')}</p>
        </>
      )}
    </Page>
  )
}

export default function StaffQueue() {
  const { t } = useTranslation()
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Queue /></StaffOnly>
}
