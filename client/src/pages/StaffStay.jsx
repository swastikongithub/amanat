import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Check, Decision, Files, flagWords, useCheck } from '../components/Check.jsx'
import { Field } from '../components/Field.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { inr, showDate, showMonth } from '../lib/format.js'

const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

function Payee({ payee, value, onChange }) {
  const { t } = useTranslation()
  if (payee.knownBy) return <li className="li"><span className="font-semibold wrap-anywhere">{payee.name}</span><span className="s block">{t(`check.known.${payee.knownBy}`)}</span></li>
  return (
    <li className="li">
      <p className="font-semibold wrap-anywhere">{payee.name}</p>
      <p className="s">{t('check.newPayee')}</p>
      <label className="tick"><input className="ck" type="checkbox" checked={!!value?.onDocument} onChange={(e) => onChange({ ...value, onDocument: e.target.checked })} /><span>{t('check.onPaper')}</span></label>
      {!value?.onDocument && <Field label={t('check.otherReason')} maxLength={300} value={value?.reason ?? ''} onChange={(e) => onChange({ ...value, reason: e.target.value })} />}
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
      {s.flags.length > 0 && <p className="note mt-4">{flagWords(s.flags.map((f) => f.kind), t)}. {t('check.flagNote')}</p>}
      {s.ownerSaid === 'no' && <p className="note mt-4">{t('check.ownerNo')}</p>}
      <div className="two mt-8">
        <div>
          <Files base={base} files={s.files.map((f) => ({ ...f, about: aboutFile(f) }))} />
          <section className="mt-10">
            <h2>{t('check.papers')}</h2>
            <p className="mt-2">{t('check.papersText')}</p>
            {proofs.length ? <ul className="mt-2">{proofs.map((f) => <li key={f.id}><label className="tick"><input className="ck" type="checkbox" checked={papers.includes(f.id)} onChange={() => setPapers(flip(papers, f.id))} /><span>{t('check.paperRight', { name: t(`proof.types.${f.type}`) })}</span></label></li>)}</ul> : <p className="note mt-4">{t('check.noPaper')}</p>}
          </section>
          <section className="mt-10">
            <h2>{t('check.payments')}</h2>
            <p className="mt-2">{t('check.paymentsText')}</p>
            {s.payments.length ? (
              <div className="wide-t" role="region" aria-label={t('check.payments')} tabIndex={0}>
                <table className="t mt-4">
                  <thead><tr><th scope="col">{t('rent.month')}</th><th scope="col">{t('rent.paid')}</th><th scope="col">{t('rent.payee')}</th><th scope="col">{t('rent.transaction')}</th><th scope="col">{t('check.seen')}</th></tr></thead>
                  <tbody>
                    {s.payments.map((p) => (
                      <tr key={p.month}>
                        <th scope="row">{showMonth(p.month)}</th><td>{inr(p.total)}</td><td className="wrap-anywhere">{p.payee ?? t('check.notGiven')}</td><td className="wrap-anywhere">{p.transactionId ?? t('check.notGiven')}</td>
                        <td>{p.file ? <input className="ck" type="checkbox" aria-label={t(p.method === 'cash' ? 'check.seenReceipt' : 'check.seenPayment', { month: showMonth(p.month) })} checked={months.includes(p.month)} onChange={() => setMonths(flip(months, p.month))} /> : t('rent.noProof')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="note mt-4">{t('check.noPayments')}</p>}
          </section>
          {s.payees.length > 0 && <section className="mt-10"><h2>{t('check.accounts')}</h2><ul className="mt-3">{s.payees.map((p) => <Payee key={p.name} payee={p} value={payees[p.name]} onChange={(v) => setPayees({ ...payees, [p.name]: v })} />)}</ul></section>}
        </div>
        <aside className="side">
          {s.status === 'asked' ? <Decision name="stay" save={save} free={['proven']} problem={problem} choices={[['proven', t('check.proven')], ['refused', t('check.refused')]]} onSave={decide} />
            : <><h2 className="text-part">{t('check.decided')}</h2><p className="mt-1" role="status">{t(`check.stayDone.${s.status}`)}</p></>}
        </aside>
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
