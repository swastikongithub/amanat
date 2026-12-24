import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Button } from '../components/Button.jsx'
import { ErrorSummary, Field } from '../components/Field.jsx'
import { AREAS } from '../components/Filters.jsx'
import { Page } from '../components/Page.jsx'
import { api } from '../lib/api.js'
import { useMe } from '../lib/session.js'
import { stored } from '../lib/stored.js'

// Kept in this tab, so that signing in does not lose what they typed.
const draft = stored('amanat.newPg', { name: '', area: AREAS[0], type: 'boys', landmark: '', howKnown: 'lives_there' }, 'sessionStorage')

export default function AddPg() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: me } = useMe()
  const form = draft.use()
  const [attempt, setAttempt] = useState(0)
  const [sent, setSent] = useState()
  const send = useMutation({
    mutationFn: () => api('/suggestions', { method: 'POST', body: form }),
    onSuccess: () => { setSent(form.name.trim()); draft.clear() },
    onError: (err) => err.status === 401 && navigate('/signin?next=/pgs/new'),
  })
  const field = (key) => ({ id: key, value: form[key], onChange: (e) => draft.set({ ...form, [key]: e.target.value }) })
  const errors = attempt && !form.name.trim() ? { name: t('add.noName') } : {}
  const choices = (keys) => keys.map((k) => [k, t(`add.${k}`)])

  const submit = (e) => {
    e.preventDefault()
    setAttempt((n) => n + 1)
    if (!form.name.trim()) return
    if (me && !me.user) navigate('/signin?next=/pgs/new')
    else send.mutate()
  }

  return (
    <Page title={t('add.title')}>
      <h1>{t('add.title')}</h1>
      {sent ? (
        <div role="status">
          <p className="lead mt-4">{t('add.done', { name: sent })}</p>
          <Link className="btn2 mt-6" to="/pgs">{t('add.back')}</Link>
        </div>
      ) : (
        <>
          <p className="lead mt-3">{t('add.lead')}</p>
          <form className="mt-8 grid max-w-146 gap-5" noValidate onSubmit={submit}>
            <ErrorSummary title={t('add.problem')} errors={errors} attempt={attempt} />
            {send.isError && send.error.status !== 401 && (
              <p role="alert" className="err">{send.error.status === 429 ? t('common.tooMany') : t('add.failed')} {send.error.status === 0 && t('common.offlineSend')}</p>
            )}
            <Field label={t('add.name')} maxLength={120} error={errors.name} {...field('name')} />
            <div className="g2">
              <Field label={t('add.area')} as="select" options={[...AREAS.map((a) => [a, a]), ['other', t('area.other')]]} {...field('area')} />
              <Field label={t('add.who')} as="select" options={[['boys', t('type.boys')], ['girls', t('type.girls')], ['co-living', t('add.both')]]} {...field('type')} />
            </div>
            <Field label={t('add.landmark')} maxLength={200} {...field('landmark')} />
            <Field label={t('add.how')} as="select" options={choices(['lives_there', 'lived_there', 'visited', 'advert'])} {...field('howKnown')} />
            <div>
              <Button className="btn" busy={send.isPending}>{t('add.send')}</Button>
              {me && !me.user && <p className="s mt-3">{t('add.signInFirst')}</p>}
            </div>
          </form>
        </>
      )}
    </Page>
  )
}
