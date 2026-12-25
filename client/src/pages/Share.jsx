import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button.jsx'
import { Choices } from '../components/Field.jsx'
import { Light } from '../components/Light.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { AskOwner, ProofState } from '../components/ProofState.jsx'
import { Replies } from '../components/Replies.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { useAtOnce } from '../lib/atOnce.js'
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

function SharedFile({ file: { file, type, agreed: saved }, say }) {
  const { t } = useTranslation()
  const [agreed, show] = useAtOnce(saved)
  const name = t(`proof.types.${type}`)
  return (
    <li className="file">
      <div><h3>{name}</h3><p className="s" role="status">{t(agreed === undefined ? 'shared.open' : agreed ? 'shared.yes' : 'shared.no')}</p></div>
      <Choices
        quiet label={name} options={[[true, t('shared.show')], [false, t('shared.hide')]]} value={agreed}
        onChange={(yes) => show(yes, say.mutateAsync({ method: 'PUT', path: `shared/${file}`, body: { agreed: yes } }))}
      />
    </li>
  )
}

// A checker would like the owner to see some files. Nothing is shown before the student says yes to each of them.
function SharedFiles({ stay }) {
  const { t } = useTranslation()
  const say = useCase(stay.id)
  const { shared } = stay.case
  if (!shared.length) return null
  return (
    <section className="part">
      <h2>{t('shared.title')}</h2>
      <p className="lead">{t('shared.text')}</p>
      <ul className="mt-4">{shared.map((file) => <SharedFile key={file.file} file={file} say={say} />)}</ul>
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
  // A case that was left out or is disputed never comes to the last step.
  const done = c.state === 'counted' ? 4 : decided ? 3 : { submitted: 0, owner_notified: 1, in_review: 2 }[c.state]
  const now = decided ? null : done
  const steps = ['proof', 'owner', 'both', 'counts']
  return (
    <>
      <p className="lead mt-2" role="status">{decided ? t(`share.decided.${c.state}`) : t('share.sentOn', { name: stay.pg.name })}</p>
      {decided && c.reason && <p className="mt-4 wrap-anywhere"><span className="block font-semibold">{t('share.reason')}</span>{c.reason}</p>}
      {!decided && <ProofState stay={stay} />}
      {!decided && stay.verification.status !== 'proven' && <AskOwner stay={stay} />}
      <SharedFiles stay={stay} />
      {c.replies.length > 0 && (
        <section className="part">
          <h2>{t('replies.title')}</h2>
          <div className="mt-4"><Replies replies={c.replies} /></div>
          {c.replies.some((r) => r.kind === 'returned' || r.kind === 'will_pay') && (
            <p className="mt-4">{t('replies.didIt')} <Pane quiet arrow="next" to="/me/refund#came">{t('replies.saveIt')}</Pane></p>
          )}
        </section>
      )}
      <ol className="way mt-10">
        {steps.map((key, i) => (
          <li key={key} aria-current={i === now ? 'step' : undefined}>
            <Light size="date" kind="onTime" fill={i < done ? 1 : i === now ? 0.5 : 0} />
            <span className="when">{t(`share.steps.${key}.when`)}</span>
            <div>
              <p className="font-semibold">{t(`share.steps.${key}.title`)}</p>
              <p className="s">{key === 'owner' && c.replyBy ? t('share.replyBy', { date: showDate(c.replyBy) }) : t(`share.steps.${key}.text`)}</p>
            </div>
            <span className={i === now ? 's font-semibold text-ink' : 's'}>{i < done ? t('share.done') : i === now ? t('share.now') : ''}</span>
          </li>
        ))}
      </ol>
      {!me?.ratings && <p className="s mt-4">{t('share.notPublic')}</p>}
      <div className="mt-8 flex flex-wrap gap-2">
        <Pane arrow="next" to="/me">{t('share.toDeposit')}</Pane>
        {(!decided || c.state === 'excluded') && <Pane busy={back.isPending} onClick={() => back.mutate({ method: 'DELETE', path: 'case' })}>{t(decided ? 'share.again' : 'share.takeBack')}</Pane>}
      </div>
      {back.isError && <p role="alert" className="bad mt-3">{t('share.takeBackFailed')}</p>}
    </>
  )
}

function Send({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const send = useCase(stay.id)
  const last = c.refunds.map((r) => r.on).sort().at(-1)
  const seen = [
    [t('share.stay'), t('share.range', { from: showDate(stay.movedIn, short), to: showDate(c.movedOutOn, short) })],
    [t('share.deposit'), inr(stay.deposit)],
    [t('share.returned'), c.returned ? t('share.returnedOn', { amount: inr(c.returned), date: showDate(last) }) : t('share.nothing')],
  ]
  return (
    <>
      <section className="mt-10"><h2>{t('share.everyone')}</h2><p className="lead mt-2">{resultLine(stay, t)}</p></section>
      <section className="part">
        <h2>{t('share.owner')}</h2>
        <dl className="facts-of">{seen.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        <p className="s mt-3">{t('share.guess')}</p>
      </section>
      <div className="part">
        <p id="share-true">{t('share.true')}</p>
        {send.isError && <p role="alert" className="bad mt-2">{t(send.error.code === 'already_counted' ? 'share.alreadyCounted' : 'share.failed')}</p>}
        {/* The press is the answer. Without it nothing is sent, and the server asks for the same yes. */}
        <Button type="button" className="btn mt-4" aria-describedby="share-true" busy={send.isPending} onClick={() => send.mutate({ method: 'POST', path: 'case', body: { true: true } })}>
          {t('share.send')}
        </Button>
      </div>
    </>
  )
}

function Never() {
  const { t } = useTranslation()
  return (
    <Night label={t('share.never')}>
      <h2 className="text-part">{t('share.never')}</h2>
      <ul className="sayings mt-2">{t('share.neverList', { returnObjects: true }).map((line) => <li key={line}>{line}</li>)}</ul>
      <p className="s mt-4">{t('share.canTakeBack')}</p>
    </Night>
  )
}

function ShareView({ stay }) {
  const { t } = useTranslation()
  const c = stay.case
  const known = ['refunded_full', 'refunded_part', 'not_refunded'].includes(c.result) && c.owed > 0
  const canSend = !c.submittedAt && known
  return (
    <Page title={t('share.title')}>
      <Pane quiet arrow="back" to="/me">{t('deposit.title')}</Pane>
      <div className="two split mt-4">
        <div>
          <h1>{t(c.submittedAt ? 'share.sentTitle' : 'share.title')}</h1>
          {c.submittedAt ? <Sent stay={stay} /> : canSend ? <Send stay={stay} /> : (
            <>
              <p className="lead mt-2">{c.dueOn ? t(c.owed ? 'share.wait' : 'share.nothingOwed', { date: showDate(c.dueOn) }) : t('share.notLeft')}</p>
              <Pane className="mt-6" arrow="next" to="/me/refund">{t('share.toRefund')}</Pane>
            </>
          )}
        </div>
        {canSend && <Never />}
      </div>
    </Page>
  )
}

export default function Share() {
  const { t } = useTranslation()
  return <StudentOnly title={t('share.title')}>{() => <StayPage title={t('share.title')} failed={t('deposit.failed')} needsDeposit>{(stay) => <ShareView key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
