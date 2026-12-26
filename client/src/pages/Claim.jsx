import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Choices, ErrorSummary, Field } from '../components/Field.jsx'
import { LoadingPage, useLoading } from '../components/Loading.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { PgField } from '../components/PgField.jsx'
import { Problem } from '../components/Problem.jsx'
import { Search } from '../components/Search.jsx'
import { api } from '../lib/api.js'
import { useClaims, useOwnerSend } from '../lib/owner.js'
import { useMe } from '../lib/session.js'
import { stored } from '../lib/stored.js'

const ROLES = ['owner', 'manager', 'caretaker']
// Kept in this tab, so that signing in does not lose what they typed.
const draft = stored('amanat.claim', { building: '', name: '', role: 'owner' }, 'sessionStorage')

function EnterCode({ claim }) {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const [asked, setAsked] = useState(false)
  const send = useOwnerSend()
  const short = !/^\d{6}$/.test(code)
  const { code: refused, details } = send.error ?? {}
  const why = refused === 'lived_here' ? 'livedHere' : `codes.${['wrong_code', 'code_over', 'wrong_state'].includes(refused) ? refused : 'failed'}`
  const problem = asked && short ? t('claim.sixDigits') : send.isError ? t(`claim.${why}`, { count: details?.left }) : null
  const submit = (e) => { e.preventDefault(); setAsked(true); if (!short) send.mutate({ path: `/claims/${claim.id}/code`, body: { code } }) }
  return (
    <section className="sec">
      <h2 className="wrap-anywhere">{t('claim.willCall', { name: claim.pg.name })}</h2>
      <p className="mt-3 max-w-[40em]">{t('claim.callText')}</p>
      <form noValidate className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submit}>
        <Field className="flex-[0_1_220px]" label={t('claim.code')} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setAsked(false) }} />
        <Button className="btn" busy={send.isPending}>{t('claim.confirm')}</Button>
      </form>
      {problem && <p role="alert" className="bad mt-3">{problem}</p>}
    </section>
  )
}

function ClaimForm({ me, taken }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const saved = draft.use()
  const form = { ...saved, building: saved.building || (params.get('pg') ?? '') }
  const [attempt, setAttempt] = useState(0)
  const [asksPg, setAsksPg] = useState(false)
  const send = useOwnerSend()
  const list = useQuery({ queryKey: ['pgs', 'sort=cost'], queryFn: () => api('/pgs?sort=cost') })
  const pgs = (list.data?.pgs ?? []).filter((p) => !taken.includes(p.id))
  // The list may still be on its way. Then the server checks the choice.
  const known = list.data ? pgs.some((p) => p.id === form.building) : !!form.building
  const missing = { ...(!known && { building: t('claim.noPg') }), ...(!form.name.trim() && { name: t('claim.noName') }) }
  const errors = attempt ? missing : {}
  const field = (key) => ({ id: key, value: form[key], error: errors[key], onChange: (e) => draft.set({ ...form, [key]: e.target.value }) })
  const submit = (e) => {
    e.preventDefault()
    setAttempt(attempt + 1)
    if (Object.keys(missing).length) return
    const signIn = () => navigate('/signin?next=/owners')
    // If the page could not learn who this is, the server says it.
    if (me && !me.user) signIn()
    else {
      send.mutate({ path: '/claims', body: { building: form.building, name: form.name.trim(), role: form.role } }, {
        onSuccess: () => { draft.clear(); setAttempt(0) }, onError: (err) => err.status === 401 && signIn(),
      })
    }
  }
  return (
    <section className="sec">
      <h2>{t(taken.length ? 'claim.another' : 'claim.form')}</h2>
      <form noValidate className="mt-5 grid max-w-146 gap-5" onSubmit={submit}>
        <ErrorSummary title={t('review.missing')} errors={errors} attempt={attempt} />
        <PgField id="building" label={t('claim.pg')} value={known && form.building} pg={pgs.find((p) => p.id === form.building)} error={errors.building} onOpen={() => setAsksPg(true)} />
        <Field label={t('claim.name')} maxLength={80} autoComplete="name" {...field('name')} />
        <Choices label={t('claim.role')} options={ROLES.map((r) => [r, t(`claim.roles.${r}`)])} value={form.role} onChange={(role) => draft.set({ ...form, role })} />
        {(send.isError || (list.isError && !list.data)) && <p role="alert" className="err">{t(send.error?.code === 'lived_here' ? 'claim.livedHere' : 'claim.failed')}</p>}
        <div>
          <Button className="btn" busy={send.isPending}>{t('claim.send')}</Button>
          {me && !me.user && <p className="s mt-3">{t('add.signInFirst')}</p>}
        </div>
      </form>
      <Search open={asksPg} onClose={() => setAsksPg(false)} not={taken} onPick={(p) => draft.set({ ...form, building: p.id })} />
    </section>
  )
}

export default function Claim() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  const { data, error, isLoading, refetch } = useClaims(!!me?.user)
  // First who this is and what they claimed. Otherwise the form would come, go and jump, and take what was pressed with it.
  if (useLoading(isPending || isLoading)) return <LoadingPage title={t('claim.title')} />
  const claims = data?.claims ?? []
  const open = claims.filter((c) => ['new', 'called'].includes(c.status))
  const closed = claims.filter((c) => ['refused', 'ended'].includes(c.status))
  return (
    <Page title={t('claim.title')}>
      <h1>{t('claim.title')}</h1>
      <p className="lead mt-3">{t('claim.lead')}</p>
      <div className="two mt-10">
        <div>
          {me?.owner && <div className="mb-10"><p role="status">{t('claim.verified')}</p><Pane className="mt-3" arrow="next" to="/owner">{t('claim.open')}</Pane></div>}
          {closed.map((c) => <p key={c.id} className="err mb-8 wrap-anywhere">{t(`claim.${c.status}`, { name: c.pg.name })} {t('myReviews.reason', { reason: c.reason })}</p>)}
          {open.map((c) => <EnterCode key={c.id} claim={c} />)}
          {error && !data ? <Problem small title={t('common.notLoaded')} error={error} retry={refetch} /> : <ClaimForm me={me} taken={claims.filter((c) => !closed.includes(c)).map((c) => c.pg.id)} />}
        </div>
        <Night label={t('claim.can')}>
          <h2 className="text-part">{t('claim.can')}</h2>
          <ul className="mt-2">{t('claim.canList', { returnObjects: true }).map((x) => <li key={x} className="li">{x}</li>)}</ul>
          <h2 className="text-part mt-7">{t('claim.cannot')}</h2>
          <ul className="mt-2">{t('claim.cannotList', { returnObjects: true }).map((x) => <li key={x} className="li">{x}</li>)}</ul>
        </Night>
      </div>
    </Page>
  )
}
