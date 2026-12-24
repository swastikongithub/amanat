import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Message } from '../components/Message.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { addDays, daysBetween, todayInIndia } from '../lib/days.js'
import { inr, showDate } from '../lib/format.js'
import { isBack } from '../lib/place.js'
import { isAmount, toPaise, useCase } from '../lib/stays.js'

const REPLY_DAYS = 7

function Step({ when, title, status, open, onFlip, children }) {
  return (
    <li className="border-b border-line">
      <button className="fold" aria-expanded={open} onClick={onFlip}><span className="when">{when}</span><span className="text-part">{title}</span><span className="s">{status}</span></button>
      {open && <div className="inner">{children}</div>}
    </li>
  )
}

function SentText({ sent }) {
  const { t } = useTranslation()
  return (
    <>
      <p>{t('refund.sentOn', { date: showDate(sent.on) })} {t(sent.own ? 'refund.ownWords' : 'refund.sentText')}</p>
      {sent.text && <p className="note mt-4 whitespace-pre-wrap" lang={sent.language}>{sent.text}</p>}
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
    first_request: { when: showDate(c.movedOutOn), sent: first, ready: true, why: t('refund.firstWhy') },
    demand: { when: demand ? showDate(demand.on) : isLate ? t('deposit.today') : t('refund.from', { date: showDate(demandFrom) }), sent: demand, ready: isLate, later: t('refund.demandLater', { date: showDate(demandFrom) }) },
    final: { when: final ? showDate(final.on) : finalFrom ? t('refund.from', { date: showDate(finalFrom) }) : t('refund.after'), sent: final, ready: !!finalFrom && today >= finalFrom, later: finalFrom ? t('refund.finalOn', { date: showDate(finalFrom) }) : t('refund.finalLater') },
  }
  // The newest step that can be done now is the one that is open.
  const now = ['final', 'demand', 'first_request'].find((k) => steps[k].ready && !steps[k].sent && !(k === 'first_request' && isLate))
  const [open, setOpen] = useState(now ?? 'outside')
  const flip = (key) => () => setOpen(open === key ? null : key)
  return (
    <ol>
      {Object.entries(steps).map(([key, s]) => (
        <Step key={key} when={s.when} title={t(`refund.steps.${key}`)} status={s.sent ? t('refund.sent') : key === now ? t('refund.now') : s.ready ? '' : t('refund.notYetStep')} open={open === key} onFlip={flip(key)}>
          {s.sent ? <SentText sent={s.sent} /> : s.ready ? <>{s.why && <p className="mb-4">{s.why}</p>}<Message stay={stay} type={key} /></> : <p>{s.later}</p>}
        </Step>
      ))}
      <Step when={t('refund.after')} title={t('refund.steps.outside')} open={open === 'outside'} onFlip={flip('outside')}>
        <ul>
          <li className="li"><strong className="font-semibold">{t('refund.helpline')}</strong> {t('refund.helplineText')}</li>
          <li className="li"><strong className="font-semibold">{t('refund.commission')}</strong> {t('refund.commissionText')} {t('refund.limit', { date: showDate(c.limitOn) })}</li>
          <li className="li"><strong className="font-semibold">{t('refund.aid')}</strong> {t('refund.aidText')}</li>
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
  const [amount, setAmount] = useState(missing ? String(missing / 100) : '')
  const [on, setOn] = useState(today)
  const [asked, setAsked] = useState(false)
  const save = useCase(stay.id)
  const good = isAmount(amount) && toPaise(amount) + c.returned <= stay.deposit && on && on <= today && on >= stay.movedIn
  const send = (e) => {
    e.preventDefault()
    setAsked(true)
    if (good) save.mutate({ method: 'POST', path: 'refunds', body: { amount: toPaise(amount), on } }, { onSuccess: () => { setAsked(false); setAmount('') } })
  }
  const late = c.fullOn ? daysBetween(c.dueOn, c.fullOn) : 0
  return (
    <section id="came" className="mt-12 scroll-mt-6">
      <h2>{t('refund.came')}</h2>
      {c.returned > 0 && (
        <>
          <p className="note mt-4" role="status">{missing ? t('refund.part', { returned: inr(c.returned), owed: inr(missing) }) : late > 0 ? t('refund.fullLate', { count: late }) : t('refund.full')}</p>
          <ul className="mt-4">
            {c.refunds.map((r) => {
              const line = t('refund.line', { amount: inr(r.amount), date: showDate(r.on) })
              return <li key={r.id} className="li flex items-center justify-between gap-4"><span>{line}</span><Button className="lnk -my-2.25" aria-label={t('refund.removeLabel', { line })} busy={save.isPending && save.variables.path === `refunds/${r.id}`} onClick={() => save.mutate({ method: 'DELETE', path: `refunds/${r.id}` })}>{t('refund.remove')}</Button></li>
            })}
          </ul>
        </>
      )}
      {missing > 0 && (
        <form noValidate className="mt-4 flex flex-wrap items-end gap-3" onSubmit={send}>
          <Field className="flex-[1_1_160px]" label={t('refund.amount')} as={Money} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Field className="flex-[1_1_160px]" label={t('refund.date')} type="date" min={stay.movedIn} max={today} value={on} onChange={(e) => setOn(e.target.value)} />
          <Button className="btn2" busy={save.isPending}>{t('refund.save')}</Button>
        </form>
      )}
      {asked && !good && <p role="alert" className="bad mt-3">{t('refund.bad')}</p>}
      {save.isError && <p role="alert" className="bad mt-3">{t('refund.failed')}</p>}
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
        <p className="lead mt-3">{t('refund.notYet')}</p>
        <Link className="btn mt-6" to="/me/leaving">{t('refund.plan')}</Link>
      </Page>
    )
  }
  const late = daysBetween(c.dueOn, today)
  const values = { amount: inr(c.owed - c.returned), date: showDate(c.dueOn), count: late }
  const done = isBack(c)
  // From 30 days after the due date, nothing back is a result too.
  const canShare = c.owed > 0 && ['refunded_full', 'refunded_part', 'not_refunded'].includes(c.result)
  return (
    <Page title={t('refund.title')}>
      <h1>{t('refund.title')}</h1>
      <p className="lead mt-3">{done ? t(c.owed ? 'refund.allBack' : 'refund.nothingOwed') : late > 0 ? t('refund.late', values) : late === 0 ? t('refund.today', values) : t('refund.waiting', values)}</p>
      <div className="two mt-10">
        <div>
          {!done && <Steps key={`sent ${c.sent.length}`} stay={stay} today={today} />}
          {c.owed > 0 && <CameBack key={`back ${c.returned}`} stay={stay} today={today} />}
        </div>
        <aside className="side">
          <h3>{t('refund.file')}</h3>
          <p className="mt-1">{t('refund.fileText')}</p>
          <Link className="btn2 mt-4" to="/me/case-file">{t('refund.openFile')}</Link>
          {c.owed > 0 && (
            <>
              <h3 className="mt-7">{t('refund.tell')}</h3>
              <p className="mt-1">{c.submittedAt ? t('share.sentOn', { name: stay.pg.name }) : canShare ? t('refund.canTell', { name: stay.pg.name }) : t('refund.tellLater', { name: stay.pg.name, date: showDate(addDays(c.dueOn, 30)) })}</p>
              {(c.submittedAt || canShare) && <Link className="btn2 mt-4" to="/me/share">{t(c.submittedAt ? 'share.see' : 'share.add')}</Link>}
            </>
          )}
        </aside>
      </div>
    </Page>
  )
}

export default function Refund() {
  const { t } = useTranslation()
  return <StudentOnly title={t('refund.title')}>{() => <StayPage title={t('refund.title')} failed={t('deposit.failed')} needsDeposit>{(stay) => <RefundView key={stay.id} stay={stay} />}</StayPage>}</StudentOnly>
}
