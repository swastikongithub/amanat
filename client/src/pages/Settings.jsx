import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Page } from '../components/Page.jsx'
import { Looks } from '../components/ProofState.jsx'
import { StudentOnly } from '../components/StudentOnly.jsx'
import { api } from '../lib/api.js'
import { PG_SKIES, SKIES, ownSky, readable, skyVars } from '../lib/skies.js'
import { useSaveSettings, useSignOut } from '../lib/session.js'

const CHOICES = ['By date', ...PG_SKIES, 'My colours']
// Where someone starts who mixes their own.
const FIRST_MIX = ['#A9CBF0', '#F3E6D6', '#FFC288']

function Background({ user }) {
  const { t } = useTranslation()
  const save = useSaveSettings()
  const { name, colours = FIRST_MIX } = user.background
  const [mix, setMix] = useState(colours)
  // Dragging in the colour picker sends many changes: save shortly after the last one.
  useEffect(() => {
    if (name !== 'My colours' || mix.join() === colours.join()) return
    const wait = setTimeout(() => save.mutate({ background: { name, colours: mix } }), 400)
    return () => clearTimeout(wait)
  }, [mix]) // only a new colour may start a save
  const parts = (choice) => (choice === 'By date' ? ['Soft morning', 'Dusk', 'Ember', 'Morning'].map((n) => SKIES[n]) : [choice === 'My colours' ? ownSky(mix) : SKIES[choice]])
  return (
    <section className="sec">
      <h2>{t('settings.background')}</h2>
      <p className="mt-3">{t('settings.backgroundText')}</p>
      <div className="swatches" role="group" aria-label={t('settings.background')}>
        {CHOICES.map((choice) => (
          <button key={choice} className="swatch" aria-pressed={choice === name} onClick={() => save.mutate({ background: choice === 'My colours' ? { name: choice, colours: mix } : { name: choice } })}>
            <span>{parts(choice).map((c, i) => <i key={i} style={skyVars(c)}><i className="sky" /></i>)}</span>
            <b>{t(`settings.skies.${choice}`)}</b>
          </button>
        ))}
      </div>
      {name === 'My colours' && (
        <>
          <div className="mix">
            {['top', 'middle', 'horizon'].map((key, i) => (
              <label key={key} className="fl">{t(`settings.${key}`)}<input type="color" value={mix[i]} onChange={(e) => setMix(mix.map((c, j) => (j === i ? e.target.value : c)))} /></label>
            ))}
          </div>
          <p className="s mt-3" role="status">{t(readable(ownSky(mix)).softened ? 'settings.softened' : 'settings.plain')}</p>
        </>
      )}
      {save.isError && <p role="alert" className="bad mt-3">{t('settings.failed')}</p>}
    </section>
  )
}

function Reminders({ user }) {
  const { t } = useTranslation()
  const save = useSaveSettings()
  // Kept here too, so that a box changes at once and does not jump back while it is saved.
  const [on, setOn] = useState(user.reminders)
  const change = (next) => { setOn(next); save.mutate({ reminders: next }, { onError: () => setOn(user.reminders) }) }
  return (
    <section className="sec">
      <h2>{t('settings.emails')}</h2>
      <div className="mt-2">
        {['rent', 'notice', 'refund'].map((key) => (
          <label key={key} className="tick">
            <input className="ck" type="checkbox" checked={on[key]} onChange={(e) => change({ ...on, [key]: e.target.checked })} />
            <span>{t(`settings.reminders.${key}`)}</span>
          </label>
        ))}
      </div>
      {save.isError && <p role="alert" className="bad mt-3">{t('settings.failed')}</p>}
    </section>
  )
}

function YourData({ user }) {
  const { t } = useTranslation()
  const save = useSaveSettings()
  const [keep, setKeep] = useState(user.keepProof)
  const [asking, setAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => api('/me', { method: 'DELETE', body: { sure: true } }),
    onSuccess: () => { localStorage.clear(); sessionStorage.clear(); window.location.assign('/pgs') },
  })
  return (
    <section className="sec">
      <h2>{t('settings.data')}</h2>
      <p className="mt-3">{t('settings.dataText')}</p>
      <label className="tick mt-3"><input className="ck" type="checkbox" checked={keep} onChange={(e) => { setKeep(e.target.checked); save.mutate({ keepProof: e.target.checked }, { onError: () => setKeep(user.keepProof) }) }} /><span>{t('settings.keepProof')}<span className="s block">{t('settings.keepProofText')}</span></span></label>
      {save.isError && <p role="alert" className="bad mt-2">{t('settings.failed')}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <a className="btn2" href="/api/me/data" download>{t('settings.download')}</a>
        <button className="btn2" aria-expanded={asking} onClick={() => setAsking(true)}>{t('settings.delete')}</button>
      </div>
      {asking && (
        <div className="err mt-5" role="alert">
          <p className="font-semibold">{t('settings.sure')}</p>
          <p>{t('settings.sureText')}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn danger" disabled={remove.isPending} onClick={() => remove.mutate()}>{t(remove.isPending ? 'settings.deleting' : 'settings.deleteAll')}</button>
            <button className="btn2 tall" onClick={() => setAsking(false)}>{t('settings.keep')}</button>
          </div>
          {remove.isError && <p className="bad mt-3">{t('settings.deleteFailed')}</p>}
        </div>
      )}
    </section>
  )
}

export default function Settings() {
  const { t } = useTranslation()
  const signOut = useSignOut()
  return (
    <StudentOnly title={t('settings.title')}>
      {(user) => (
        <Page title={t('settings.title')}>
          <h1>{t('settings.title')}</h1>
          <div className="mt-8 max-w-192">
            <section className="sec">
              <h2>{t('settings.language')}</h2>
              <div className="mt-4"><button className="btn2" aria-pressed>{t('settings.english')}</button></div>
              <p className="s mt-3">{t('settings.languageText')}</p>
            </section>
            <Background user={user} />
            <Reminders user={user} />
            <section className="sec"><h2>{t('settings.opened')}</h2><p className="mt-3">{t('settings.openedText')}</p><div className="mt-3"><Looks /></div></section>
            <YourData user={user} />
            <section className="sec"><button className="btn2" disabled={signOut.isPending} onClick={() => signOut.mutate()}>{t('nav.signOut')}</button></section>
          </div>
        </Page>
      )}
    </StudentOnly>
  )
}
