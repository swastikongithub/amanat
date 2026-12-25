import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button.jsx'
import { Choices } from '../components/Field.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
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
  const money = [
    [w('deposit', { date: showDate(stay.movedIn) }), stay.deposit],
    ...(c.movedOutOn ? [[w('accepted'), accepted], [w('returned'), c.returned], [w('owed'), Math.max(0, c.owed - c.returned)]] : []),
  ]
  const total = stay.payments.reduce((sum, p) => sum + p.total, 0)
  const photos = stay.files.filter((f) => f.type === 'room_photo')
  // One pair shows how it will look. The PDF has them all.
  const area = ROOM_AREAS.find((a) => photos.some((f) => f.area === a && f.lastDay)) ?? photos[0]?.area
  const pair = [[photos.findLast((f) => f.area === area && !f.lastDay), 'firstDay'], [photos.find((f) => f.area === area && f.lastDay), 'lastDay']].filter(([f]) => f)
  return (
    <div className="mt-12">
      <h2>{w(`title.${TITLES[c.result ?? c.state] ?? 'notBack'}`)}</h2>
      <p className="lead mt-1 wrap-anywhere">{stay.pg.name}, {stay.pg.area}. {showDate(today)}.</p>
      <dl className="facts-of mt-4">{money.map(([name, amount]) => <div key={name}><dt>{name}</dt><dd>{inr(amount)}</dd></div>)}</dl>
      {include.includes('timeline') && (
        <>
          <h3 className="mt-12">{w('timeline')}</h3>
          <ol className="dated mt-2">{lines.map(([on, text], i) => <li key={i}><span className="when">{showDate(on)}</span><span>{text}</span></li>)}</ol>
        </>
      )}
      {include.includes('rent') && stay.payments.length > 0 && <><h3 className="mt-12">{w('rent')}</h3><p className="mt-1">{w('months', { count: stay.payments.length, amount: inr(total) })}</p></>}
      {include.includes('photos') && pair.length > 0 && (
        <>
          <h3 className="mt-12">{w('photos')}</h3>
          <div className="both mt-3">
            {pair.map(([file, day]) => {
              const words = `${t(`rooms.${area}.name`)}, ${w(day)}`
              return <figure key={day}><PrivateImage stay={stay.id} file={file} alt={words} className="pic aspect-4/3" /><figcaption className="s mt-1">{words}</figcaption></figure>
            })}
          </div>
        </>
      )}
      <p className="s mt-6">{w('attached')}</p>
    </div>
  )
}

function CaseFileView({ stay }) {
  const { t } = useTranslation()
  const [include, setInclude] = useState(PARTS)
  const get = useMutation({ mutationFn: download })
  return (
    <Page title={t('caseFile.page')}>
      <Pane quiet arrow="back" to="/me/refund">{t('caseFile.back')}</Pane>
      <div className="two split mt-4">
        <div>
          <h1>{t('caseFile.page')}</h1>
          <p className="lead mt-2">{t('caseFile.preview')}</p>
          <Preview stay={stay} include={include} />
        </div>
        <Night label={t('caseFile.include')}>
          <h2 className="text-part">{t('caseFile.include')}</h2>
          <Choices
            className="mt-4" quiet several label={t('caseFile.include')} options={PARTS.map((part) => [part, t(`caseFile.parts.${part}`)])}
            value={include} onChange={(now) => setInclude(PARTS.filter((part) => now.includes(part)))}
          />
          <Button className="btn mt-6 w-full" busy={get.isPending} onClick={() => get.mutate({ id: stay.id, include })}>{t('caseFile.download')}</Button>
          {get.isError && <p role="alert" className="bad mt-3">{t(get.error.status === 0 ? 'common.offlineSend' : get.error.status === 429 ? 'caseFile.tooMany' : 'caseFile.failed')}</p>}
          <p className="s mt-4">{t('caseFile.check')}</p>
          <p className="s mt-2">{t('caseFile.language')}</p>
        </Night>
      </div>
    </Page>
  )
}

export default function CaseFile() {
  const { t } = useTranslation()
  return <StudentOnly title={t('caseFile.page')}>{() => <StayPage title={t('caseFile.page')} failed={t('deposit.failed')} needsDeposit>{(stay) => <CaseFileView stay={stay} />}</StayPage>}</StudentOnly>
}
