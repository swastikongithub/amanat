import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fits, waysOut } from './find.js'
import { inr } from './format.js'
import { useAllPgs } from './pgList.js'

export const PAUSE = 250 // ms after the last letter

// What is chosen shows here at once. The address follows, after `pause` ms for something that changes many times in a row.
export function useDraft(value, onChange) {
  const [draft, setDraft] = useState(value)
  const waiting = useRef({})
  const newest = useRef(onChange)
  useLayoutEffect(() => { newest.current = onChange })
  // Something else changed the address, such as Back. What someone is typing right now stays, also a space at its end.
  useLayoutEffect(() => {
    setDraft((now) => ({ ...value, ...(now.q?.trim() === value.q && { q: now.q }), ...waiting.current.part }))
  }, [JSON.stringify(value)])
  const send = () => {
    const { part } = waiting.current
    clearTimeout(waiting.current.timer)
    waiting.current = {}
    if (part) newest.current(part)
  }
  useEffect(() => () => clearTimeout(waiting.current.timer), [])
  const set = (part, pause) => {
    setDraft((now) => ({ ...now, ...part }))
    clearTimeout(waiting.current.timer)
    waiting.current = { part: { ...waiting.current.part, ...part }, timer: pause && setTimeout(send, pause) }
    // The choice is painted first, and then the page behind it: on a slow phone that takes a moment longer.
    if (!pause) requestAnimationFrame(() => setTimeout(send))
  }
  return [draft, set, send]
}

// What to say when nothing fits, and the changes that help, the smallest one first. Empty while there is nothing to say.
export function useWaysOut(filters, all) {
  const { t } = useTranslation()
  if (!all) return []
  return waysOut(all, filters).map(({ key, change, count, lowest }) => {
    const about = { count, area: filters.area, name: filters.q, who: t(`find.whoSay.${filters.who || 'any'}`) }
    return {
      change,
      why: t(`find.way.${key}`, { ...about, amount: lowest && inr(lowest) }),
      action: t(`find.try.${key}`, { ...about, amount: change.max && inr(change.max * 100) }),
    }
  })
}

// What was chosen when a sheet opened. It stays among its choices, so that nothing moves away under the finger that lets go of it.
export function useOnOpen(open, value) {
  const [seen, setSeen] = useState({ open, value })
  if (seen.open !== open) setSeen({ open, value: open ? value : seen.value })
  return seen.value
}

// What a sheet with filters needs. The page behind changes at once, and `count` says how many PGs there are now.
// pgs: every PG with this name, undefined until they are there.
export function useChoosing({ open, filters, total, onChange, onClose }) {
  const all = useAllPgs(filters.q, open)
  const [draft, set, send] = useDraft(filters, onChange)
  const pgs = all.data?.pgs
  // Counted here, so that the number is there before the server has answered. The server sends 300 PGs at most.
  const count = pgs && all.data.total === pgs.length && draft.q === filters.q ? pgs.filter((pg) => fits(pg, draft)).length : total
  const [way] = useWaysOut(draft, count === 0 && pgs)
  const close = () => { send(); onClose() }
  return { draft, set, pgs, count, way, close }
}
