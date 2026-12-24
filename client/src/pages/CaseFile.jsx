import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Icon } from '../components/Icon.jsx'
import { Page } from '../components/Page.jsx'
import { PrivateImage } from '../components/PrivateImage.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { ApiError } from '../lib/api.js'
import { todayInIndia } from '../lib/days.js'
import { inr, showDate } from '../lib/format.js'
import { ROOM_AREAS } from '../lib/stays.js'

const PARTS = ['timeline', 'rent', 'photos']
const TITLES = { refunded_full: 'back', refunded_part: 'part', moved_out: 'waiting', active: 'held', notice_given: 'held' }

async function download({ id, include }) {
  const res = await fetch(`/api/stays/${id}/case-file?include=${include.join(',')}`).catch(() => { throw new ApiError(0, { code: 'offline' }) })
  if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => null))?.error)
  const url = URL.createObjectURL(await res.blob())
  Object.assign(document.createElement('a'), { href: url, download: 'amanat-case-file.pdf' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function Preview({ stay, include }) {
  const { t } = useTranslation()
  const c = stay.case
  const today = todayInIndia()
  const w = (key, values) => t(`caseFile.${key}`, values)
  const accepted = c.cuts.filter((x) => x.response === 'accepted').reduce((sum, x) => sum + x.amount, 0)
  const lines = [
    [stay.movedIn, stay.depositHow ? w('movedInBy', { how: t(`start.ways.${stay.depositHow}`) }) : w('movedIn')],
    c.noticeOn && [c.noticeOn, w('notice')], c.movedOutOn && [c.movedOutOn, w('movedOut')], c.dueOn && c.dueOn <= today && [c.dueOn, w('due')],
    ...c.sent.filter((m) => m.type !== 'notice').map((m) => [m.on, w(`sent.${m.type}`)]), ...c.refunds.map((r) => [r.on, w('came', { amount: inr(r.amount) })]),
  ].filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]))
  const total = stay.payments.reduce((sum, p) => sum + p.total, 0)
  const photos = stay.files.filter((f) => f.type === 'room_photo')
  // One pair shows how it will look. The PDF has them all.
  const area = ROOM_AREAS.find((a) => photos.some((f) => f.area === a && f.lastDay)) ?? photos[0]?.area
  const pair = [[photos.findLast((f) => f.area === area && !f.lastDay), 'firstDay'], [photos.find((f) => f.area === area && f.lastDay), 'lastDay']].filter(([f]) => f)
  return (
    <div className="paper">
      <h2>{w(`title.${TITLES[c.result ?? c.state] ?? 'notBack'}`)}</h2>
      <p className="mt-2">{stay.pg.name}, {stay.pg.area}. {showDate(today)}.</p>
      <dl className="kv mt-6">
        <dt>{w('deposit', { date: showDate(stay.movedIn) })}</dt><dd>{inr(stay.deposit)}</dd>
        {c.movedOutOn && <><dt>{w('accepted')}</dt><dd>{inr(accepted)}</dd><dt>{w('returned')}</dt><dd>{inr(c.returned)}</dd><dt>{w('owed')}</dt><dd>{inr(Math.max(0, c.owed - c.returned))}</dd></>}
      </dl>
      {include.includes('timeline') && (
        <>
          <h3 className="mt-8">{w('timeline')}</h3>
          <table className="t mt-2"><tbody>{lines.map(([on, text], i) => <tr key={i}><td className="whitespace-nowrap">{showDate(on)}</td><td className="w-full">{text}</td></tr>)}</tbody></table>
        </>
      )}
      {include.includes('rent') && stay.payments.length > 0 && <><h3 className="mt-8">{w('rent')}</h3><p className="mt-1">{w('months', { count: stay.payments.length, amount: inr(total) })}</p></>}
      {include.includes('photos') && pair.length > 0 && (
        <>
          <h3 className="mt-8">{w('photos')}</h3>
          <div className="g2 mt-3">{pair.map(([file, day]) => <figure key={day}><PrivateImage stay={stay.id} file={file} alt={`${t(`rooms.${area}.name`)}, ${w(day)}`} className="pic aspect-4/3" /><figcaption className="s mt-1">{t(`rooms.${area}.name`)}, {w(day)}</figcaption></figure>)}</div>
        </>
      )}
      <p className="s mt-8">{w('attached')}</p>
    </div>
  )
}

function CaseFileView({ stay }) {
  const { t } = useTranslation()
  const [include, setInclude] = useState(PARTS)
  const get = useMutation({ mutationFn: download })
  return (
    <Page title={t('caseFile.page')} className="w pt-4 pb-18">
      <Link className="lnk back" to="/me/refund"><Icon name="back" /><span>{t('caseFile.back')}</span></Link>
      <h1 className="mt-2">{t('caseFile.page')}</h1>
      <div className="two mt-8">
        <Preview stay={stay} include={include} />
        <aside className="side">
          <h3>{t('caseFile.include')}</h3>
          <ul className="mt-1">
            {PARTS.map((part) => <li key={part}><label className="tick"><input className="ck" type="checkbox" checked={include.includes(part)} onChange={(e) => setInclude(e.target.checked ? PARTS.filter((p) => p === part || include.includes(p)) : include.filter((p) => p !== part))} /><span>{t(`caseFile.parts.${part}`)}</span></label></li>)}
          </ul>
          <p className="s mt-3">{t('caseFile.language')}</p>
          <Button className="btn mt-5 w-full" busy={get.isPending} onClick={() => get.mutate({ id: stay.id, include })}><span aria-live="polite">{t('caseFile.download')}</span></Button>
          {get.isError && <p role="alert" className="bad mt-3">{t(get.error.status === 0 ? 'common.offlineSend' : get.error.status === 429 ? 'caseFile.tooMany' : 'caseFile.failed')}</p>}
          <p className="s mt-3">{t('caseFile.check')}</p>
        </aside>
      </div>
    </Page>
  )
}

export default function CaseFile() {
  const { t } = useTranslation()
  return <StudentOnly title={t('caseFile.page')}>{() => <StayPage title={t('caseFile.page')} failed={t('deposit.failed')} needsDeposit>{(stay) => <CaseFileView stay={stay} />}</StayPage>}</StudentOnly>
}
