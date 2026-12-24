import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Icon } from '../components/Icon.jsx'
import { Page } from '../components/Page.jsx'
import { AskOwner, ProofState } from '../components/ProofState.jsx'
import { Replies } from '../components/Replies.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { daysBetween } from '../lib/days.js'
import { inr, showDate } from '../lib/format.js'
import { useMe } from '../lib/session.js'
import { useCase } from '../lib/stays.js'

const short = { month: 'long', year: 'numeric' }

// What the public counts will gain, in one sentence.
function resultLine(stay, t) {
  const c = stay.case
  if (c.result === 'refunded_full') return c.onTime ? t('share.result.onTime', { name: stay.pg.name }) : t('share.result.late', { name: stay.pg.name, count: daysBetween(c.dueOn, c.fullOn) })
  return t(c.result === 'refunded_part' ? 'share.result.part' : 'share.result.nothing', { name: stay.pg.name })
}

// A checker would like the owner to see some files. Nothing is shown before the student says yes to each of them.
function SharedFiles({ stay }) {
  const { t } = useTranslation()
  const say = useCase(stay.id)
  const { shared } = stay.case
  if (!shared.length) return null
  return (
    <section className="mt-8">
      <h2>{t('shared.title')}</h2>
      <p className="mt-3">{t('shared.text')}</p>
      <ul className="mt-4">
        {shared.map(({ file, type, agreed }) => {
          const name = t(`proof.types.${type}`)
          return (
            <li key={file} className="file">
              <div><h3>{name}</h3><p className="s" role="status">{t(agreed === undefined ? 'shared.open' : agreed ? 'shared.yes' : 'shared.no')}</p></div>
              <div className="flex gap-2" role="group" aria-label={name}>
                {[true, false].map((yes) => <Button key={String(yes)} className="btn2" aria-pressed={agreed === yes} busy={say.isPending && say.variables.path === `shared/${file}` && say.variables.body.agreed === yes} onClick={() => say.mutate({ method: 'PUT', path: `shared/${file}`, body: { agreed: yes } })}>{t(yes ? 'shared.show' : 'shared.hide')}</Button>)}
              </div>
            </li>
          )
        })}
      </ul>
      {say.isError && <p role="alert" className="bad mt-3">{t('settings.failed')}</p>}
    </section>
  )
}

function Sent({ stay }) {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const c = stay.case
  const back = useCase(stay.id)
  const decided = ['counted', 'disputed', 'excluded'].includes(c.state)
  const at = decided ? 3 : { submitted: 0, owner_notified: 1, in_review: 2 }[c.state]
  const steps = ['proof', 'owner', 'both', 'counts']
  return (
    <div className="mt-6 max-w-190">
      <p className="lead" role="status">{decided ? t(`share.decided.${c.state}`) : t('share.sentOn', { name: stay.pg.name })}</p>
      {decided && c.reason && <p className="note mt-4 wrap-anywhere"><span className="block font-semibold">{t('share.reason')}</span>{c.reason}</p>}
      {!decided && <ProofState stay={stay} />}
      {!decided && stay.verification.status !== 'proven' && <AskOwner stay={stay} />}
      <SharedFiles stay={stay} />
      {c.replies.length > 0 && (
        <section className="mt-8">
          <h2>{t('replies.title')}</h2>
          <div className="mt-4"><Replies replies={c.replies} /></div>
          {c.replies.some((r) => r.kind === 'returned' || r.kind === 'will_pay') && <p className="mt-4">{t('replies.didIt')} <Link className="lnk min-h-6.5" to="/me/refund#came">{t('replies.saveIt')}</Link></p>}
        </section>
      )}
      <ol className="mt-8">
        {steps.map((key, i) => (
          <li key={key} className="step" aria-current={i === at ? 'step' : undefined}>
            <span className="when">{t(`share.steps.${key}.when`)}</span>
            <div><p className="font-semibold">{t(`share.steps.${key}.title`)}</p><p className="s">{key === 'owner' && c.replyBy ? t('share.replyBy', { date: showDate(c.replyBy) }) : t(`share.steps.${key}.text`)}</p></div>
            <span className={i === at && !decided ? 's font-semibold text-ink' : 's'}>{i < at || decided ? t('share.done') : i === at ? t('share.now') : ''}</span>
          </li>
        ))}
      </ol>
      {!me?.ratings && <p className="s mt-4">{t('share.notPublic')}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="btn2" to="/me">{t('share.toDeposit')}</Link>
        {(!decided || c.state === 'excluded') && <Button className="btn2" busy={back.isPending} onClick={() => back.mutate({ method: 'DELETE', path: 'case' })}>{t(decided ? 'share.again' : 'share.takeBack')}</Button>}
      </div>
      {back.isError && <p role="alert" className="bad mt-3">{t('share.takeBackFailed')}</p>}
    </div>
  )
}

function Send({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const [ok, setOk] = useState(false)
  const [asked, setAsked] = useState(false)
  const send = useCase(stay.id)
  const last = c.refunds.map((r) => r.on).sort().at(-1)
  const submit = (e) => { e.preventDefault(); setAsked(true); if (ok) send.mutate({ method: 'POST', path: 'case', body: { true: true } }) }
  return (
    <div className="two mt-8">
      <div>
        <section className="sec"><h2>{t('share.everyone')}</h2><p className="lead mt-3">{resultLine(stay, t)}</p></section>
        <section className="sec">
          <h2>{t('share.owner')}</h2>
          <dl className="kv mt-4 max-w-110">
            <dt>{t('share.stay')}</dt><dd>{t('share.range', { from: showDate(stay.movedIn, short), to: showDate(c.movedOutOn, short) })}</dd>
            <dt>{t('share.deposit')}</dt><dd>{inr(stay.deposit)}</dd>
            <dt>{t('share.returned')}</dt><dd>{c.returned ? t('share.returnedOn', { amount: inr(c.returned), date: showDate(last) }) : t('share.nothing')}</dd>
          </dl>
          <p className="mt-4">{t('share.guess')}</p>
        </section>
        <section className="sec pb-0">
          <form noValidate onSubmit={submit}>
            <label className="tick"><input className="ck" type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} aria-describedby={asked && !ok ? 'share-bad' : undefined} /><span>{t('share.true')}</span></label>
            {asked && !ok && <p id="share-bad" role="alert" className="bad mt-2">{t('share.tick')}</p>}
            {send.isError && <p role="alert" className="bad mt-2">{t('share.failed')}</p>}
            <Button className="btn mt-4" busy={send.isPending}>{t('share.send')}</Button>
          </form>
        </section>
      </div>
      <aside className="side">
        <h2 className="text-part">{t('share.never')}</h2>
        <ul className="mt-2">{t('share.neverList', { returnObjects: true }).map((line) => <li key={line} className="li">{line}</li>)}</ul>
        <p className="s mt-3">{t('share.canTakeBack')}</p>
      </aside>
    </div>
  )
}

function ShareView({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const known = ['refunded_full', 'refunded_part', 'not_refunded'].includes(c.result) && c.owed > 0
  return (
    <Page title={t('share.title')} className="w pt-4 pb-18">
      <Link className="lnk back" to="/me"><Icon name="back" /><span>{t('deposit.title')}</span></Link>
      <h1 className="mt-2">{t(c.submittedAt ? 'share.sentTitle' : 'share.title')}</h1>
      {c.submittedAt ? <Sent stay={stay} /> : known ? <Send stay={stay} /> : (
        <>
          <p className="lead mt-3">{c.dueOn ? t(c.owed ? 'share.wait' : 'share.nothingOwed', { date: showDate(c.dueOn) }) : t('share.notLeft')}</p>
          <Link className="btn2 mt-6" to="/me/refund">{t('share.toRefund')}</Link>
        </>
      )}
    </Page>
  )
}

export default function Share() {
  const { t } = useTranslation()
  return <StudentOnly title={t('share.title')}>{() => <StayPage title={t('share.title')} failed={t('deposit.failed')} needsDeposit>{(stay) => <ShareView key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
