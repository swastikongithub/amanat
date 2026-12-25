import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Lines, Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Problem } from '../components/Problem.jsx'
import { Sheet, useLast } from '../components/Sheet.jsx'
import { StaffOnly } from '../components/StaffOnly.jsx'
import { api } from '../lib/api.js'
import { showDate } from '../lib/format.js'

const TYPES = ['notice', 'first_request', 'demand', 'final']
const LANGUAGES = ['en', 'hi', 'pa']
const PLACES = ['pg', 'deposit', 'owed', 'moved_in', 'last_day', 'due', 'reply_by', 'notice_days']

function Edit({ template, open, onClose }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const { type, language, version, text: old = '', status } = template
  const [text, setText] = useState(old)
  const [lawyer, setLawyer] = useState('')
  const save = useMutation({
    mutationFn: ({ path, method, body }) => api(`/staff/templates/${type}/${language}${path}`, { method, body }),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['staff', 'templates'] }); onClose() },
  })
  const changed = text.trim() !== old
  return (
    <Sheet title={`${t(`templates.types.${type}`)}, ${t(`templates.names.${language}`)}`} open={open} onClose={onClose} wide>
      <form className="mt-5 grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ path: '', method: 'PUT', body: { text: text.trim() } }) }}>
        <Field label={t('templates.text')} as="textarea" lang={language} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} hint={t('templates.places', { list: PLACES.map((p) => `{{${p}}}`).join(' ') })} />
        <p className="s">{t('templates.saveNote')}</p>
        <Button busy={save.isPending} notYet={(!changed || !text.trim()) && t('templates.wordsFirst')}>{t('templates.save')}</Button>
      </form>
      {status === 'approved' && !changed && <p className="mt-6">{t('templates.approvedOn', { name: template.approvedBy, date: showDate(template.approvedOn) })}</p>}
      {version && status !== 'approved' && !changed && (
        <form className="mt-8 grid gap-4 border-t border-line pt-6" onSubmit={(e) => { e.preventDefault(); save.mutate({ path: '/approve', method: 'POST', body: { version, approvedBy: lawyer.trim() } }) }}>
          <Field label={t('templates.approvedBy', { version })} maxLength={120} value={lawyer} onChange={(e) => setLawyer(e.target.value)} hint={t('templates.approveText')} />
          <Button className="btn2" busy={save.isPending} notYet={!lawyer.trim() && t('templates.lawyerFirst')}>{t('templates.approve')}</Button>
        </form>
      )}
      {save.isError && <p role="alert" className="err mt-4">{save.error.code === 'unknown_places' ? t('templates.unknown', { list: save.error.details.places.join(', ') }) : t('templates.failed')}</p>}
    </Sheet>
  )
}

function Messages() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(null)
  const last = useLast(open)
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['staff', 'templates'], queryFn: () => api('/staff/templates') })
  const pending = useLoading(isPending)
  const find = (type, language) => data.templates.find((x) => x.type === type && x.language === language)
  return (
    <Page title={t('templates.title')}>
      <h1>{t('templates.title')}</h1>
      <p className="lead mt-3">{t('templates.lead')}</p>
      {pending && <Shapes className="mt-8"><Lines /></Shapes>}
      {error && !data && <Problem small title={t('templates.loadFailed')} error={error} retry={refetch} />}
      {!pending && data && (
        <div className="wide-t" role="region" aria-label={t('templates.title')} tabIndex={0}>
          <table className="t with-controls mt-8">
            <thead><tr><th scope="col" className="w-34/100">{t('templates.message')}</th>{LANGUAGES.map((l) => <th key={l} scope="col" className="w-22/100">{t(`templates.names.${l}`)}</th>)}</tr></thead>
            <tbody>
              {TYPES.map((type) => (
                <tr key={type}>
                  <th scope="row">{t(`templates.types.${type}`)}</th>
                  {LANGUAGES.map((language) => {
                    const x = find(type, language)
                    const status = t(`templates.status.${x.status}`)
                    return (
                      <td key={language}>
                        <Pane quiet arrow="next" aria-haspopup="dialog" aria-label={t('templates.open', { message: t(`templates.types.${type}`), language: t(`templates.names.${language}`), status })} onClick={() => setOpen(x)}>{status}</Pane>
                        {x.usedVersion && x.usedVersion !== x.version && <span className="s block">{t('templates.older', { version: x.usedVersion })}</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {last && <Edit key={`${last.type} ${last.language} ${last.version}`} template={last} open={!!open} onClose={() => setOpen(null)} />}
    </Page>
  )
}

export default function StaffMessages() {
  const { t } = useTranslation()
  return <StaffOnly title={t('templates.title')} roles={['admin']}><Messages /></StaffOnly>
}
