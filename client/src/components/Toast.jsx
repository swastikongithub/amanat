import { useMutationState } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pane } from './Pane.jsx'

const LONG = 6000

let show = () => {}
let count = 0
// Says what just happened, for 6 seconds, on any page: toast(t('proof.deleted'), undo). `undo` gives a promise.
export const toast = (text, undo) => show({ text, undo, id: ++count })

// Without internet, what someone saves waits here and is sent by itself later. Say so, or it looks stuck.
export const useWaits = () => useMutationState({ filters: { predicate: (m) => m.state.isPaused } }).length > 0

// Stands once in the frame, always, because a screen reader only reads out what changes in a place that it knows.
export function Toast() {
  const { t } = useTranslation()
  const [said, setSaid] = useState(null)
  const [last, setLast] = useState(null)
  const [touched, setTouched] = useState(false)
  const [away, setAway] = useState(false)
  const waits = useWaits()
  const now = said ?? (waits ? { text: t('common.waits'), id: 0 } : null)
  if (now && now.id !== last?.id) setLast(now)
  const { id, text, undo } = now ?? last ?? {}

  useEffect(() => {
    show = setSaid
    const look = () => setAway(document.hidden)
    document.addEventListener('visibilitychange', look)
    return () => { show = () => {}; document.removeEventListener('visibilitychange', look) }
  }, [])
  // Its time stops while someone points at it, is in it with the keyboard, or looks at another app.
  useEffect(() => {
    if (!said || touched || away) return
    const end = setTimeout(() => setSaid(null), LONG)
    return () => clearTimeout(end)
  }, [said, touched, away])

  const back = async () => {
    setTouched(false)
    // The button leaves at once, so nobody presses it twice, and the keyboard goes on from the page.
    setSaid({ id, text })
    document.getElementById('main')?.focus({ preventScroll: true })
    try { await undo(); toast(t('common.undone')) } catch { toast(t('common.undoFailed'), undo) }
  }
  return (
    <div className="toast-box" role="status">
      {last && (
        <div
          className={now ? 'toast' : 'toast gone'} inert={!now}
          onPointerEnter={() => setTouched(true)} onPointerLeave={() => setTouched(false)} onPointerCancel={() => setTouched(false)} onFocus={() => setTouched(true)} onBlur={() => setTouched(false)}
        >
          {/* A new element each time: a screen reader also says the same words again. */}
          <p key={id}>{text}</p>
          {undo && <Pane onClick={back}>{t('common.undo')}</Pane>}
        </div>
      )}
    </div>
  )
}
