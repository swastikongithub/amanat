import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Check, Decision, Files, Mark, Told, flagWords, useCheck } from '../components/Check.jsx'
import { Field } from '../components/Field.jsx'
import { Night } from '../components/Night.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { fileName } from '../lib/files.js'
import { inr, showDate, showMonth } from '../lib/format.js'

const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

function Payee({ payee, value, onChange }) {
  const { t } = useTranslation()
  if (payee.knownBy) return <li className="li"><span className="font-semibold wrap-anywhere">{payee.name}</span><span className="s block">{t(`check.known.${payee.knownBy}`)}</span></li>
  return (
    <li className="li">
      <p className="font-semibold wrap-anywhere">{payee.name}</p>
      <p className="s mb-3">{t('check.newPayee')}</p>
      <Mark on={!!value?.onDocument} label={t('check.onPaperLabel', { name: payee.name })} onChange={(onDocument) => onChange({ ...value, onDocument })}>{t('check.onPaper')}</Mark>
      {!value?.onDocument && <Field className="mt-4" label={t('check.otherReason')} maxLength={300} value={value?.reason ?? ''} onChange={(e) => onChange({ ...value, reason: e.target.value })} />}
    </li>
  )
}

// One month as the student saved it. The checker compares it with its file.
function Payment({ payment: p, marked, onMark }) {
  const { t } = useTranslation()
  const cash = p.method === 'cash'
  const name = t(cash ? 'check.seenReceipt' : 'check.seenPayment', { month: showMonth(p.month) })
  const facts = [
    p.paidOn && t('check.paidOn', { date: showDate(p.paidOn) }), p.payee ? t('check.paidTo', { payee: p.payee }) : t('check.noPayee'),
    cash ? t('check.inCash') : p.transactionId ? t('check.paidId', { id: p.transactionId }) : t('check.noId'),
  ]
  return (
    <li className="file">
      <div><h3>{t('check.payment', { month: showMonth(p.month), amount: inr(p.total) })}</h3><p className="s wrap-anywhere">{facts.filter(Boolean).join(' ')}</p></div>
      {p.file ? <Mark on={marked} label={t('check.rightLabel', { name })} onChange={onMark}>{t('check.right')}</Mark> : <p className="s">{t('rent.noProof')}</p>}
    </li>
  )
}

function StayView({ base, data: s }) {
  const { t } = useTranslation()
  const save = useCheck(base)
  const [papers, setPapers] = useState([])
  const [months, setMonths] = useState([])
  const [payees, setPayees] = useState({})
  const aboutFile = (f) => s.payments.filter((p) => p.file === f.id).map((p) => showMonth(p.month)).join(', ')
  const cash = s.payments.filter((p) => p.method === 'cash').map((p) => p.month)
  const decide = (decision, reason) => save.mutate({ method: 'PUT', body: decision === 'refused' ? { decision, reason } : {
    decision, reason, papers, months: months.filter((m) => !cash.includes(m)), receipts: months.filter((m) => cash.includes(m)),
    payees: Object.entries(payees).filter(([, v]) => v.onDocument || v.reason?.trim()).map(([name, v]) => ({ name, onDocument: !!v.onDocument, ...(!v.onDocument && { reason: v.reason.trim() }) })),
  } })
  const problem = (err) => (err.code === 'not_proven' ? t('check.notProven', { list: err.details.missing.map((m) => t(`check.missing.${m}`)).join(' ') }) : undefined)
  const proofs = s.files.filter((f) => ['agreement', 'police_form'].includes(f.type))
  return (
    <>
      <p className="mt-2">{t('check.stayLine', { name: s.student, date: showDate(s.movedIn) })}</p>
      {s.flags.length > 0 && <p className="mt-3 max-w-[40em]">{flagWords(s.flags.map((f) => f.kind), t)}. {t('check.flagNote')}</p>}
      {s.ownerSaid === 'no' && <p className="mt-3 max-w-[40em]">{t('check.ownerNo')}</p>}
      <div className="two mt-8">
        <div>
          <Files base={base} files={s.files.map((f) => ({ ...f, about: aboutFile(f) }))} />
          <section className="mt-10">
            <h2>{t('check.papers')}</h2>
            <p className="mt-2">{t('check.papersText')}</p>
            {proofs.length ? (
              <ul className="marks mt-2">
                {proofs.map((f) => {
                  const name = fileName(f, s.files, t)
                  return <li key={f.id} className="file"><h3>{name}</h3><Mark on={papers.includes(f.id)} label={t('check.rightLabel', { name })} onChange={() => setPapers(flip(papers, f.id))}>{t('check.right')}</Mark></li>
                })}
              </ul>
            ) : <p className="lead mt-3">{t('check.noPaper')}</p>}
          </section>
          <section className="mt-10">
            <h2>{t('check.payments')}</h2>
            <p className="mt-2">{t('check.paymentsText')}</p>
            {s.payments.length ? <ul className="marks mt-2">{s.payments.map((p) => <Payment key={p.month} payment={p} marked={months.includes(p.month)} onMark={() => setMonths(flip(months, p.month))} />)}</ul>
              : <p className="lead mt-3">{t('check.noPayments')}</p>}
          </section>
          {s.payees.length > 0 && <section className="mt-10"><h2>{t('check.accounts')}</h2><ul className="mt-3">{s.payees.map((p) => <Payee key={p.name} payee={p} value={payees[p.name]} onChange={(v) => setPayees({ ...payees, [p.name]: v })} />)}</ul></section>}
        </div>
        <Night label={t(s.status === 'asked' ? 'check.decision' : 'check.decided')}>
          {s.status === 'asked' ? <Decision save={save} free={['proven']} problem={problem} choices={[['proven', t('check.proven')], ['refused', t('check.refused')]]} onSave={decide} />
            : <Told now title={t('check.decided')} text={t(`check.stayDone.${s.status}`)} />}
        </Night>
      </div>
    </>
  )
}

export default function StaffStay() {
  const { t } = useTranslation()
  const { id } = useParams()
  const base = `stays/${id}`
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Check key={id} base={base} title={(pg) => t('check.stayTitle', { pg })}>{(data) => <StayView base={base} data={data} />}</Check></StaffOnly>
}
