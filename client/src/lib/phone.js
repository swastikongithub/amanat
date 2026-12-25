import { useSyncExternalStore } from 'react'

// Up to here a page has the layout of a phone, and up to here text and picture stand below each other. The same numbers as in app.css.
export const PHONE_WIDTH = 760
const NARROW_WIDTH = 1040

// Pure functions use the numbers above in tests, where there is no window.
const watch = (words) => {
  const query = globalThis.matchMedia?.(words)
  const subscribe = (tell) => { query.addEventListener('change', tell); return () => query.removeEventListener('change', tell) }
  return [query, () => useSyncExternalStore(subscribe, () => query.matches)]
}
export const [phone, usePhone] = watch(`(max-width: ${PHONE_WIDTH}px)`)
export const [, useNarrow] = watch(`(max-width: ${NARROW_WIDTH}px)`)
// A low window has smaller gaps, never smaller text.
export const [, useLow] = watch(`(max-width: ${PHONE_WIDTH}px) and (max-height: 740px), (min-width: ${PHONE_WIDTH + 1}px) and (max-height: 799px)`)
