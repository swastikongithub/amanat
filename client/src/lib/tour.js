import { useSyncExternalStore } from 'react'

// Where the tour stands: null before it asked, 0 while it asks, then one number for each step, and OVER.
// It stays there while someone looks at another page, so that nobody loses the rest because they tried something.
export const OVER = -1
let at = null
const listeners = new Set()
const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell) }
export const tour = {
  get: () => at,
  go: (to) => { at = to; listeners.forEach((tell) => tell()) },
  use: () => useSyncExternalStore(subscribe, tour.get),
}

// On a phone the pages of a record have no tabs, so one step speaks of all of them.
export const stepsOf = (isPhone) => (isPhone ? ['deposit', 'find', 'settings'] : ['rent', 'proof', 'leaving', 'find', 'settings'])
