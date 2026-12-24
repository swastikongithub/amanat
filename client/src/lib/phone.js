import { useSyncExternalStore } from 'react'

// Up to here a page has the layout of a phone. The same number as in app.css.
export const PHONE_WIDTH = 760

// Pure functions use the number above in tests, where there is no window.
export const phone = globalThis.matchMedia?.(`(max-width: ${PHONE_WIDTH}px)`)

const subscribe = (tell) => { phone.addEventListener('change', tell); return () => phone.removeEventListener('change', tell) }
export const usePhone = () => useSyncExternalStore(subscribe, () => phone.matches)
