import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { lastSearch } from '../lib/pgList.js'
import { Icon } from './Icon.jsx'
import { Pane } from './Pane.jsx'
import { toast } from './Toast.jsx'

// To the list with its choices. Someone who came from there goes back to the same place in it.
export function Back() {
  const { t } = useTranslation()
  const { state } = useLocation()
  const navigate = useNavigate()
  const go = (e) => {
    if (!state?.list || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    navigate(-1 - (state.steps ?? 0))
  }
  return <Link className="pg-icon pg-back" to={`/pgs${lastSearch.get()}`} aria-label={t('pg.back')} title={t('pg.back')} onClick={go}><Icon name="back" /></Link>
}

// Gives the word that says what happened: nothing for a phone's own menu, which says it itself.
async function shareLink(name) {
  const link = { title: name, url: window.location.origin + window.location.pathname }
  try {
    // Phones have their own share menu, with WhatsApp in it.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share(link); return null }
    await navigator.clipboard.writeText(link.url)
    return 'pg.copied'
  } catch (err) {
    return err.name === 'AbortError' ? null : 'pg.copyFailed'
  }
}

export function Share({ name }) {
  const { t } = useTranslation()
  const [text, setText] = useState('pg.share')
  return <Pane onClick={async () => setText((await shareLink(name)) ?? 'pg.share')}><span aria-live="polite">{t(text)}</span></Pane>
}

// On a phone it is an icon, so the answer stands in the message at the bottom.
export function ShareIcon({ name }) {
  const { t } = useTranslation()
  const share = async () => { const said = await shareLink(name); if (said) toast(t(said)) }
  return <button type="button" className="pg-icon pg-share" aria-label={t('pg.share')} title={t('pg.share')} onClick={share}><Icon name="share" /></button>
}
