import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button.jsx'
import { Lights } from '../components/Lights.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { Looks } from '../components/ProofState.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { LoadingColumn, StudentOnly } from '../components/StudentOnly.jsx'
import { TwoAnswers } from '../components/TwoAnswers.jsx'
import { api } from '../lib/api.js'
import { useAtOnce } from '../lib/atOnce.js'
import { useMe, useSaveSettings, useSignOut } from '../lib/session.js'
import { PG_SKIES, ownSky, readable } from '../lib/skies.js'
import { tour } from '../lib/tour.js'

const OWN = 'My colours'
const CHOICES = ['By date', ...PG_SKIES, OWN]
// The skies of a stay, from the first day to the day the money comes back. Each one is a quarter of the picture.
const DATES = ['Morning', 'Dawn', 'Dusk', 'Ember']
// Where someone starts who mixes their own.
const FIRST_MIX = ['#A9CBF0', '#F3E6D6', '#FFC288']
const PARTS = ['top', 'middle', 'horizon']

const pane = (fill) => ({ kind: fill ? 'onTime' : 'none', fill })
const THREE_OF_FOUR = [1, 1, 1, 0].map(pane)
const ONE = [pane(1)]

// A sky of their own is no name in the list of skies, so it is drawn like a first screen, as My deposit will show it.
const inCard = (width, height) => ({ left: width * 0.16, width: width * 0.68, ground: height * 0.79, tall: height * 0.55, most: 16, gap: 0.26 })
const OwnSky = ({ colours, ...lights }) => <Lights size="hero" sky={ownSky(colours)} panes={THREE_OF_FOUR} place={inCard} {...lights} />

function OwnColours({ colours, open, onClose, onSave, busy, failed }) {
  const { t } = useTranslation()
  const [mix, setMix] = useState(colours)
  return (
    <Sheet title={t('settings.ownTitle')} open={open} onClose={onClose}>
      <OwnSky className="mt-5 h-45 rounded-pic" colours={mix} label={t('settings.ownPicture')} />
      <div className="mix">
        {PARTS.map((part, i) => (
          <label key={part} className="fl">{t(`settings.${part}`)}<input type="color" value={mix[i]} onChange={(e) => setMix(mix.map((c, j) => (j === i ? e.target.value : c)))} /></label>
        ))}
      </div>
      <p className="s mt-3" role="status">{t(readable(ownSky(mix)).softened ? 'settings.softened' : 'settings.plain')}</p>
      <div className="sheet-end">
        {failed && <p role="alert" className="bad">{t('settings.failed')}</p>}
        <Button busy={busy} onClick={() => onSave(mix)}>{t('settings.ownSave')}</Button>
      </div>
    </Sheet>
  )
}

function Skies({ user }) {
  const { t } = useTranslation()
  const save = useSaveSettings()
  const title = useId()
  const [mixing, setMixing] = useState(false)
  const { name, colours } = user.background
  // Their own colours are kept, also while another sky is chosen.
  const pick = (choice, own = choice === OWN ? colours ?? FIRST_MIX : colours, done) => save.mutate({ background: { name: choice, ...(own && { colours: own }) } }, done)
  return (
    <section className="mt-8">
      <h2 id={title} className="text-part">{t('settings.background')}</h2>
      <p className="lead mt-1">{t('settings.backgroundText')}</p>
      <div className="swatches" role="group" aria-labelledby={title}>
        {CHOICES.map((choice) => (
          <button key={choice} type="button" className="swatch" aria-pressed={choice === name} onClick={() => pick(choice)}>
            <span>
              {choice === 'By date' ? DATES.map((sky, i) => <Lights key={sky} sky={sky} panes={ONE} style={{ clipPath: `inset(0 ${75 - 25 * i}% 0 ${25 * i}%)` }} />)
                : choice === OWN ? <OwnSky colours={colours ?? FIRST_MIX} /> : <Lights sky={choice} panes={THREE_OF_FOUR} />}
            </span>
            <b>{t(`settings.skies.${choice}`)}</b>
          </button>
        ))}
      </div>
      {save.isError && !mixing && <p role="alert" className="bad mt-3">{t('settings.failed')}</p>}
      <Pane className="mt-4" arrow="next" onClick={() => setMixing(true)}>{t('settings.own')}</Pane>
      <OwnColours
        colours={colours ?? FIRST_MIX} open={mixing} onClose={() => setMixing(false)} busy={save.isPending} failed={save.isError}
        onSave={(mix) => pick(OWN, mix, { onSuccess: () => setMixing(false) })}
      />
    </section>
  )
}

// One question and its control, with a line below it.
const Setting = ({ ask, text, children }) => (
  <li className="set"><div><p>{ask}</p>{text && <p className="s wrap-anywhere">{text}</p>}</div>{children}</li>
)

function Reminders({ user, rules }) {
  const { t } = useTranslation()
  const save = useSaveSettings()
  const [on, show] = useAtOnce(user.reminders)
  const change = (key) => (value) => { const reminders = { ...on, [key]: value }; show(reminders, save.mutateAsync({ reminders })) }
  const when = { rent: { count: rules.rentDay, ordinal: true }, notice: { count: rules.daysBefore }, refund: { count: rules.daysBefore } }
  return (
    <>
      {Object.entries(when).map(([key, day]) => (
        <li key={key} className="set">
          <TwoAnswers
            label={t(`settings.reminders.${key}.ask`)} hint={t(`settings.reminders.${key}.text`)} value={on[key]} onChange={change(key)}
            options={[[true, t(`settings.reminders.${key}.yes`, day)], [false, t('settings.never')]]}
          />
        </li>
      ))}
      {save.isError && <li role="alert" className="bad py-3">{t('settings.failed')}</li>}
    </>
  )
}

function KeepProof({ user, rules }) {
  const { t } = useTranslation()
  const save = useSaveSettings()
  const [keep, show] = useAtOnce(user.keepProof)
  return (
    <li className="set">
      <TwoAnswers
        label={t('settings.keepProof')} hint={t('settings.keepProofText')} error={save.isError ? t('settings.failed') : undefined} value={keep} onChange={(keepProof) => show(keepProof, save.mutateAsync({ keepProof }))}
        options={[[false, t('settings.keepShort', { count: rules.keepMonths })], [true, t('settings.keepLong')]]}
      />
    </li>
  )
}

function DeleteAccount() {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => api('/me', { method: 'DELETE', body: { sure: true } }),
    onSuccess: () => { localStorage.clear(); sessionStorage.clear(); window.location.assign('/pgs') },
  })
  return (
    <Setting ask={t('settings.deleteAsk')} text={t('settings.deleteText')}>
      <Pane aria-label={t('settings.deleteAsk')} onClick={() => setAsking(true)}>{t('settings.delete')}</Pane>
      <Sheet title={t('settings.sure')} open={asking} onClose={() => setAsking(false)}>
        <p className="mt-3">{t('settings.sureText')}</p>
        {remove.isError && <p role="alert" className="bad mt-3">{t('settings.deleteFailed')}</p>}
        <div className="mt-6 grid gap-2">
          <Button className="btn danger" busy={remove.isPending} onClick={() => remove.mutate()}>{t('settings.deleteAll')}</Button>
          <Button className="btn2" data-first onClick={() => setAsking(false)}>{t('settings.keep')}</Button>
        </div>
      </Sheet>
    </Setting>
  )
}

function View({ user }) {
  const { t } = useTranslation()
  const { data: { rules } } = useMe()
  const signOut = useSignOut()
  return (
    <Page title={t('settings.title')} className="w col page">
      <h1>{t('settings.title')}</h1>
      <Skies user={user} />
      <ul className="mt-8 border-t border-line pt-2">
        <Setting ask={t('settings.language')} text={t('settings.languageText')}><p className="text-menu shrink-0">{t('settings.english')}</p></Setting>
        <Reminders user={user} rules={rules} />
        <KeepProof user={user} rules={rules} />
        <Setting ask={t('settings.downloadAsk')} text={t('settings.downloadText')}>
          <Pane href="/api/me/data" download aria-label={t('settings.downloadAsk')}>{t('settings.download')}</Pane>
        </Setting>
        <Setting ask={t('settings.tourAsk')} text={t('settings.tourText')}>
          <Pane to="/me" onClick={() => tour.go(1)}>{t('settings.tour')}</Pane>
        </Setting>
        <DeleteAccount />
        <Setting ask={t('settings.signedIn')} text={user.email}>
          <Pane busy={signOut.isPending || signOut.isSuccess} onClick={() => signOut.mutate()}>{t('nav.signOut')}</Pane>
        </Setting>
        {signOut.isError && <li role="alert" className="bad py-3">{t('nav.stillIn')}</li>}
      </ul>
      <section className="part">
        <h2 className="text-part">{t('settings.opened')}</h2>
        <p className="lead mt-1">{t('settings.openedText')}</p>
        <Looks />
      </section>
    </Page>
  )
}

export default function Settings() {
  const { t } = useTranslation()
  return <StudentOnly title={t('settings.title')} loading={<LoadingColumn title={t('settings.title')} />}>{(user) => <View user={user} />}</StudentOnly>
}
