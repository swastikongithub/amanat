import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Message } from '../components/Message.jsx'
import { Money } from '../components/Money.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { addDays, daysBetween, todayInIndia } from '../lib/days.js'
import { inr, showDate } from '../lib/format.js'
import { isBack } from '../lib/place.js'
import { isAmount, newId, toPaise, useCase } from '../lib/stays.js'

const REPLY_DAYS = 7
const short = { day: 'numeric', month: 'long' }

function Step({ when, title, status, open, onFlip, children }) {
  return (
    <li className="go">
      <button type="button" className="fold" aria-expanded={open} onClick={onFlip}><span className="when">{when}</span><span className="text-part">{title}</span><span className="s">{status}</span></button>
      {open && <div className="inner">{children}</div>}
    </li>
  )
}

function SentText({ sent }) {
  const { t } = useTranslation()
  return (
    <>
      <p>{t('refund.sentOn', { date: showDate(sent.on) })} {t(sent.own ? 'refund.ownWords' : 'refund.sentText')}</p>
      {sent.text && <p className="mt-3 whitespace-pre-wrap" lang={sent.language}>{sent.text}</p>}
    </>
  )
}

function Steps({ stay, today }) {
  const { t } = useTranslation()
  const c = stay.case
  const last = (type) => c.sent.findLast((m) => m.type === type)
  const [first, demand, final] = [last('first_request'), last('demand'), last('final')]
  const demandFrom = addDays(c.dueOn, 1)
  const finalFrom = demand && addDays(demand.on, REPLY_DAYS + 1)
  const isLate = today >= demandFrom
  const steps = {
    first_request: { when: showDate(c.movedOutOn, short), sent: first, ready: true, why: t('refund.firstWhy') },
    demand: { when: demand ? showDate(demand.on, short) : isLate ? t('deposit.today') : t('refund.from', { date: showDate(demandFrom, short) }), sent: demand, ready: isLate, later: t('refund.demandLater', { date: showDate(demandFrom) }) },
    final: { when: final ? showDate(final.on, short) : finalFrom ? t('refund.from', { date: showDate(finalFrom, short) }) : t('refund.after'), sent: final, ready: !!finalFrom && today >= finalFrom, later: finalFrom ? t('refund.finalOn', { date: showDate(finalFrom) }) : t('refund.finalLater') },
  }
  // The newest step that can be done now is the one that is open.
  const now = ['final', 'demand', 'first_request'].find((k) => steps[k].ready && !steps[k].sent && !(k === 'first_request' && isLate))
  const [open, setOpen] = useState(now ?? 'outside')
  const flip = (key) => () => setOpen(open === key ? null : key)
  return (
    <ol>
      {Object.entries(steps).map(([key, s]) => (
        <Step key={key} when={s.when} title={t(`refund.steps.${key}`)} status={s.sent ? t('refund.sent') : key === now ? t('refund.now') : s.ready ? '' : t('refund.notYetStep')} open={open === key} onFlip={flip(key)}>
          {s.sent ? <SentText sent={s.sent} /> : s.ready ? <>{s.why && <p className="lead mb-4">{s.why}</p>}<Message stay={stay} type={key} /></> : <p className="lead">{s.later}</p>}
        </Step>
      ))}
      <Step when={t('refund.after')} title={t('refund.steps.outside')} open={open === 'outside'} onFlip={flip('outside')}>
        <ul className="sayings">
          <li><strong className="font-semibold">{t('refund.helpline')}</strong> {t('refund.helplineText')}</li>
          <li><strong className="font-semibold">{t('refund.commission')}</strong> {t('refund.commissionText')} {t('refund.limit', { date: showDate(c.limitOn) })}</li>
          <li><strong className="font-semibold">{t('refund.aid')}</strong> {t('refund.aidText')}</li>
        </ul>
        <p className="s mt-3">{t('refund.general')}</p>
      </Step>
    </ol>
  )
}

function CameBack({ stay, today }) {
  const { t } = useTranslation()
  const c = stay.case
  const missing = Math.max(0, c.owed - c.returned)
  // Until something is typed, the whole deposit stands there. Not the rest of it once a part came back:
  // a second quick press would save money that never came.
  const [typed, setTyped] = useState(null)
  const amount = typed ?? (missing && !c.returned ? String(missing / 100) : '')
  const [on, setOn] = useState(today)
  const [asked, setAsked] = useState(false)
  // The same ID until it is saved: pressing again after a lost answer does not count the money twice.
  const [id, setId] = useState(newId)
  const save = useCase(stay.id)
  const startAgain = () => { setAsked(false); setTyped(''); setOn(today); setId(newId()) }
  // The answer can be lost after the refund was saved. The list tells, and then this ID is used up. Something else that was typed since stays.
  const sent = save.isError ? save.variables.body : undefined
  const held = sent && c.refunds.find((r) => r.id === sent.id)
  const arrived = !!held && held.amount === sent.amount && held.on === sent.on
  if (held && id === sent.id) {
    if (arrived && toPaise(amount) === sent.amount && on === sent.on) startAgain()
    else setId(newId())
  }
  const about = useId()
  const badAmount = !isAmount(amount) || toPaise(amount) + c.returned > stay.deposit
  const badDay = !on || on > today || on < stay.movedIn
  const wrong = asked && (badAmount || badDay)
  // One sentence for both fields. Only the one that is wrong is marked.
  const mark = (bad) => (asked && bad ? { 'aria-invalid': true, 'aria-describedby': about } : {})
  const send = (e) => {
    e.preventDefault()
    setAsked(true)
    if (!badAmount && !badDay) save.mutate({ method: 'POST', path: 'refunds', body: { id, amount: toPaise(amount), on } }, { onSuccess: startAgain })
  }
  // An empty field is nothing typed: with nothing back any more, it gets the whole deposit again.
  const remove = (r) => save.mutate({ method: 'DELETE', path: `refunds/${r.id}` }, { onSuccess: () => setTyped((now) => now || null) })
  return (
    <section id="came" className="scroll-mt-6">
      <h2 className="text-part">{t(missing ? 'refund.came' : 'refund.cameBack')}</h2>
      {missing > 0 && <p className="lead mt-1" role="status">{c.returned ? t('refund.part', { returned: inr(c.returned), owed: inr(missing) }) : t('refund.cameText')}</p>}
      {c.returned > 0 && (
        <ul className="sayings mt-2">
          {c.refunds.map((r) => {
            const line = t('refund.line', { amount: inr(r.amount), date: showDate(r.on) })
            return (
              <li key={r.id} className="flex items-center justify-between gap-4">
                <span>{line}</span>
                {!c.submittedAt && <Pane aria-label={t('refund.removeLabel', { line })} busy={save.isPending && save.variables.path === `refunds/${r.id}`} onClick={() => remove(r)}>{t('refund.remove')}</Pane>}
              </li>
            )
          })}
        </ul>
      )}
      {missing > 0 && (
        <form noValidate className="mt-5 grid gap-5" onSubmit={send}>
          <Field label={t('refund.amount')} as={Money} value={amount} onChange={(e) => setTyped(e.target.value)} {...mark(badAmount)} />
          <Field label={t('refund.date')} type="date" min={stay.movedIn} max={today} value={on} onChange={(e) => setOn(e.target.value)} {...mark(badDay)} />
          {wrong && <p id={about} role="alert" className="bad">{t('refund.bad')}</p>}
          <Button className="btn2" busy={save.isPending && save.variables.method === 'POST'}>{t('refund.save')}</Button>
        </form>
      )}
      {save.isError && !arrived && <p role="alert" className="bad mt-3">{t('refund.failed')}</p>}
    </section>
  )
}

function RefundView({ stay }) {
  const { t } = useTranslation()
  const { hash } = useLocation()
  const c = stay.case
  const today = todayInIndia()
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])
  if (!c.movedOutOn) {
    return (
      <Page title={t('refund.title')}>
        <h1>{t('refund.title')}</h1>
        <p className="lead mt-2">{t('refund.notYet')}</p>
        <Link className="btn mt-6" to="/me/leaving">{t('refund.plan')}</Link>
      </Page>
    )
  }
  const late = daysBetween(c.dueOn, today)
  const values = { amount: inr(c.owed - c.returned), date: showDate(c.dueOn), count: late }
  const done = isBack(c)
  // From 30 days after the due date, nothing back is a result too.
  const canShare = c.owed > 0 && ['refunded_full', 'refunded_part', 'not_refunded'].includes(c.result)
  const title = !done ? t('refund.titleNow', values) : c.owed ? t('refund.titleBack', { amount: inr(c.owed) }) : t('deposit.left.none')
  const backLate = c.fullOn ? daysBetween(c.dueOn, c.fullOn) : 0
  const story = done ? (!c.owed ? t('refund.nothingOwed') : backLate > 0 ? t('refund.fullLate', { count: backLate }) : t('refund.full')) : late > 0 ? t('refund.late', values) : late === 0 ? t('refund.today', values) : t('refund.waiting', values)
  return (
    <Page title={t('refund.title')}>
      <div className="two split">
        <div>
          <h1>{title}</h1>
          <p className="lead mt-2" role="status">{story}</p>
          {!done && <div className="mt-6"><Steps key={`sent ${c.sent.length}`} stay={stay} today={today} /></div>}
          {c.owed > 0 && (
            <section className="part">
              <h2>{t('refund.tell')}</h2>
              <p className="lead">{c.submittedAt ? t('share.sentOn', { name: stay.pg.name }) : canShare ? t('refund.canTell', { name: stay.pg.name }) : t('refund.tellLater', { name: stay.pg.name, date: showDate(addDays(c.dueOn, 30)) })}</p>
              {(c.submittedAt || canShare) && <Pane className="mt-4" arrow="next" to="/me/share">{t(c.submittedAt ? 'share.see' : 'share.add')}</Pane>}
            </section>
          )}
        </div>
        <Night label={c.owed > 0 ? t('refund.came') : t('refund.file')}>
          {c.owed > 0 && <><CameBack stay={stay} today={today} /><hr className="night-line" /></>}
          <h2 className="text-part">{t('refund.file')}</h2>
          <p className="lead mt-1">{t('refund.fileText')}</p>
          <Pane className="mt-4" arrow="next" to="/me/case-file">{t('refund.openFile')}</Pane>
        </Night>
      </div>
    </Page>
  )
}

export default function Refund() {
  const { t } = useTranslation()
  return <StudentOnly title={t('refund.title')}>{() => <StayPage title={t('refund.title')} failed={t('deposit.failed')} needsDeposit>{(stay) => <RefundView key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
