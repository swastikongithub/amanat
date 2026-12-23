import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { useCase } from '../lib/stays.js'
import { Problem } from './Problem.jsx'

const LANGUAGES = ['en', 'hi', 'pa']

// A message to the PG. The words come only from the server, and only when a lawyer has approved them.
// Until then the student gets the facts, and writes the message in their own words.
export function Message({ stay, type, onSent }) {
  const { t } = useTranslation()
  const [language, setLanguage] = useState('en')
  const [copied, setCopied] = useState(false)
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['stays', stay.id, 'message', type, language], queryFn: () => api(`/stays/${stay.id}/messages/${type}?language=${language}`) })
  const sent = useCase(stay.id)
  const send = (own) => sent.mutate({ method: 'POST', path: `messages/${type}/sent`, body: { language, own } }, { onSuccess: onSent })
  const copy = async () => { try { await navigator.clipboard.writeText(data.text); setCopied(true) } catch { setCopied(false) } }
  return (
    <div>
      <div role="group" aria-label={t('message.language')} className="flex flex-wrap gap-2">
        {LANGUAGES.map((k) => <button key={k} type="button" className="btn2" lang={k} aria-pressed={k === language} onClick={() => { setLanguage(k); setCopied(false) }}>{t(`languages.${k}`)}</button>)}
      </div>
      {isPending && <div role="status" aria-label={t('common.loading')} className="mt-4"><b className="sk h-24" /></div>}
      {error && <Problem title={t('message.failed')} error={error} retry={refetch} />}
      {data?.status === 'approved' && (
        <>
          <p lang={language} className="msg mt-4 whitespace-pre-wrap">{data.text}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="btn" onClick={copy}><span aria-live="polite">{t(copied ? 'message.copied' : 'message.copy')}</span></button>
            <a className="btn2 tall" href={`https://wa.me/?text=${encodeURIComponent(data.text)}`} target="_blank" rel="noreferrer">{t('message.whatsapp')}</a>
            <button type="button" className="btn2 tall" disabled={sent.isPending} onClick={() => send(false)}>{t('message.sent')}</button>
          </div>
        </>
      )}
      {data?.status === 'awaiting_review' && (
        <>
          <div className="msg mt-4">
            <p className="font-semibold">{t('message.waiting')}</p>
            <p className="mt-1">{t('message.waitingText')}</p>
            <dl className="kv mt-4 max-w-110">
              {Object.entries(data.facts).map(([key, value]) => <div key={key} className="contents"><dt>{t(`message.facts.${key}`)}</dt><dd className="wrap-anywhere">{value}</dd></div>)}
            </dl>
          </div>
          <button type="button" className="btn mt-4" disabled={sent.isPending} onClick={() => send(true)}>{t('message.own')}</button>
        </>
      )}
      {sent.isError && <p role="alert" className="bad mt-3">{t('message.sendFailed')}</p>}
      <p className="s mt-3">{t('message.youSend')}</p>
    </div>
  )
}
