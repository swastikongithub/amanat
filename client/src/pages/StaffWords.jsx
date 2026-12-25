import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Check, Decision, Told, useCheck } from '../components/Check.jsx'
import { Night } from '../components/Night.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'

// Words that wait to be public: of an owner, or a student's answer to a question.
function WordsView({ base, data: w }) {
  const { t } = useTranslation()
  const save = useCheck(base)
  return (
    <div className="two mt-8">
      <div>
        <p className="max-w-[38em] whitespace-pre-line wrap-anywhere">{w.text}</p>
        {(w.review ?? w.question) && <section className="mt-10"><h2>{t(w.question ? 'check.asked' : 'check.under')}</h2><p className="mt-3 whitespace-pre-line wrap-anywhere">{w.review ?? w.question}</p></section>}
      </div>
      <Night label={t(w.status === 'waiting' ? 'check.decision' : 'check.decided')}>
        {w.status === 'waiting' ? (
          <>
            <Decision save={save} choices={['passed', 'refused'].map((k) => [k, t(`check.review.${k}`)])} onSave={(decision, reason) => save.mutate({ path: '/decide', body: { decision, reason } })} />
            <p className="s mt-4">{t(w.question ? 'check.answerRule' : 'check.wordsRule')}</p>
          </>
        ) : <Told now title={t('check.decided')} text={t(`check.wordsDone.${w.status}`)} />}
      </Night>
    </div>
  )
}

export default function StaffWords({ kind }) {
  const { t } = useTranslation()
  const { id } = useParams()
  const base = `${kind}/${id}`
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Check key={id} base={base} title={(pg) => t(kind === 'answers' ? 'check.answerTitle' : 'check.wordsTitle', { pg })}>{(data) => <WordsView base={base} data={data} />}</Check></StaffOnly>
}
