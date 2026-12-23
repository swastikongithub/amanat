import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Check, Decision, useCheck } from '../components/Check.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'

function WordsView({ base, data: w }) {
  const { t } = useTranslation()
  const save = useCheck(base)
  return (
    <div className="two mt-8">
      <div>
        <p className="lead whitespace-pre-line wrap-anywhere">{w.text}</p>
        {w.review && <section className="mt-10"><h2>{t('check.under')}</h2><p className="mt-3 whitespace-pre-line wrap-anywhere">{w.review}</p></section>}
      </div>
      <aside className="side">
        {w.status === 'waiting' ? <><Decision name="words" save={save} choices={['passed', 'refused'].map((k) => [k, t(`check.review.${k}`)])} onSave={(decision, reason) => save.mutate({ path: '/decide', body: { decision, reason } })} /><p className="s mt-4">{t('check.wordsRule')}</p></>
          : <><h2 className="h">{t('check.decided')}</h2><p className="mt-1" role="status">{t(`check.wordsDone.${w.status}`)}</p></>}
      </aside>
    </div>
  )
}

export default function StaffWords() {
  const { t } = useTranslation()
  const { id } = useParams()
  const base = `words/${id}`
  return <StaffOnly title={t('queue.title')} roles={['reviewer', 'admin']}><Check key={id} base={base} title={(pg) => t('check.wordsTitle', { pg })}>{(data) => <WordsView base={base} data={data} />}</Check></StaffOnly>
}
