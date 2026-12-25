import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { copyText } from '../lib/copy.js'
import { useCase } from '../lib/stays.js'
import { Button } from './Button.jsx'
import { Choices } from './Field.jsx'
import { Shapes } from './Loading.jsx'
import { Problem } from './Problem.jsx'

const LANGUAGES = ['en', 'hi', 'pa']

// A message to the PG. The words come only from the server, and only when a lawyer has approved them.
// Until then the student gets the facts, and writes the message in their own words.
export function Message({ stay, type, onSent }) {
  const { t } = useTranslation()
  const [language, setLanguage] = useState('en')
  const [copied, setCopied] = useState(null)
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['stays', stay.id, 'message', type, language], queryFn: () => api(`/stays/${stay.id}/messages/${type}?language=${language}`) })
  const sent = useCase(stay.id)
  const send = (own) => sent.mutate({ method: 'POST', path: `messages/${type}/sent`, body: { language, own } }, { onSuccess: onSent })
  const copy = async (text) => setCopied(await copyText(text))
  const facts = Object.entries(data?.facts ?? {}).map(([key, value]) => [t(`message.facts.${key}`), value])
  // A choice only when a lawyer has approved the words in some language. It stays while another language loads.
  const choose = language !== 'en' || data?.languages?.length > 0
  return (
    <div>
      {choose && <Choices quiet label={t('message.language')} options={LANGUAGES.map((k) => [k, t(`languages.${k}`), k])} value={language} onChange={(k) => { setLanguage(k); setCopied(null) }} />}
      {isPending && <Shapes className="mt-4"><b className="sk h-24" /></Shapes>}
      {error && !data && <Problem small title={t('message.failed')} error={error} retry={refetch} />}
      {data?.status === 'approved' && (
        <>
          <p lang={language} className="notice mt-4 whitespace-pre-wrap">{data.text}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="btn" onClick={() => copy(data.text)}><span aria-live="polite">{t(copied ? 'message.copied' : 'message.copy')}</span></button>
            <a className="btn2" href={`https://wa.me/?text=${encodeURIComponent(data.text)}`} target="_blank" rel="noreferrer">{t('message.whatsapp')}</a>
            <Button type="button" className="btn2" busy={sent.isPending} onClick={() => send(false)}>{t('message.sent')}</Button>
          </div>
        </>
      )}
      {data?.status === 'awaiting_review' && (
        <>
          <div className="mt-5">
            <p className="font-semibold">{t('message.waiting')}</p>
            <p className="mt-1">{t('message.waitingText')}</p>
            <dl className="kv mt-4 max-w-110">
              {facts.map(([name, value]) => <div key={name} className="contents"><dt>{name}</dt><dd className="wrap-anywhere">{value}</dd></div>)}
            </dl>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="btn" onClick={() => copy(facts.map((f) => f.join(': ')).join('\n'))}><span aria-live="polite">{t(copied ? 'message.copied' : 'message.copyFacts')}</span></button>
            <Button type="button" className="btn2" busy={sent.isPending} onClick={() => send(true)}>{t('message.own')}</Button>
          </div>
        </>
      )}
      {copied === false && <p role="alert" className="bad mt-3">{t(data?.text ? 'message.copyFailed' : 'message.copyFactsFailed')}</p>}
      {sent.isError && <p role="alert" className="bad mt-3">{t('message.sendFailed')}</p>}
      <p className="s mt-3">{t('message.youSend')}</p>
    </div>
  )
}
