import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../lib/api.js'
import { showDate, showDay } from '../lib/format.js'
import { useCase } from '../lib/stays.js'
import { Button } from './Button.jsx'
import { Shapes } from './Loading.jsx'

// After a student asked us to check their stay: where that is, and what to do when it was not enough.
export function ProofState({ stay }) {
  const { t } = useTranslation()
  const again = useCase(stay.id)
  const { status, reason } = stay.verification
  if (status === 'none') return null
  if (status !== 'refused') return <p className="note mt-4" role="status">{t(`proofState.${status}`)}</p>
  return (
    <div className="err mt-4">
      <p className="font-semibold">{t('proofState.refused')}</p>
      <p className="mt-1 wrap-anywhere">{reason}</p>
      <Button className="btn2 mt-3" busy={again.isPending} onClick={() => again.mutate({ method: 'POST', path: 'ask-again' })}>{t('proofState.again')}</Button>
      {again.isError && <p role="alert" className="bad mt-2">{t('settings.failed')}</p>}
    </div>
  )
}

// A case that was sent is being read, so its dates, cuts and proof stay as they are.
export function LockedNote({ stay }) {
  const { t } = useTranslation()
  return stay.case.submittedAt ? <p className="note mt-4">{t('share.locked')} <Link className="lnk min-h-6.5" to="/me/share">{t('share.see')}</Link></p> : null
}

// Every time someone else opened a file, newest first.
export function Looks({ most }) {
  const { t } = useTranslation()
  const { data, isError } = useQuery({ queryKey: ['looks'], queryFn: () => api('/me/looks') })
  if (isError) return <p className="mt-1">{t('looks.failed')}</p>
  if (!data) return <Shapes><b className="sk mt-3" /></Shapes>
  if (!data.looks.length) return <p className="mt-1">{t('looks.nobody')}</p>
  return (
    <>
      <ul className="mt-1">{data.looks.slice(0, most).map((l, i) => <li key={i} className="li">{t('looks.line', { who: t(`looks.${l.role}`), file: t(`proof.types.${l.file}`), date: showDay(l.at) })}<span className="s block">{t(`looks.why.${l.reason}`)}</span></li>)}</ul>
      {most && data.looks.length > most && <Link className="lnk" to="/me/settings">{t('looks.all')}</Link>}
    </>
  )
}

// Another way to prove a stay: an owner that we verified says yes. The student sees first what the owner will read.
export function AskOwner({ stay }) {
  const { t } = useTranslation()
  const ask = useCase(stay.id)
  const { here, askedAt, answer } = stay.owner
  if (stay.verification.status === 'proven' || (!here && !askedAt)) return null
  if (askedAt) return <p className="note mt-4" role="status">{t(`askOwner.${answer ?? 'waiting'}`)}</p>
  return (
    <div className="box mt-4">
      <h3>{t('askOwner.title')}</h3>
      <p className="mt-1">{t(stay.room ? 'askOwner.textRoom' : 'askOwner.text', { date: showDate(stay.movedIn), room: stay.room })}</p>
      <Button type="button" className="btn2 mt-3" busy={ask.isPending} onClick={() => ask.mutate({ method: 'POST', path: 'ask-owner' })}>{t('askOwner.ask')}</Button>
      {ask.isError && <p role="alert" className="bad mt-2">{t('settings.failed')}</p>}
    </div>
  )
}
