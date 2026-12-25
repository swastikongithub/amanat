import { useSyncExternalStore } from 'react'

// What this tab keeps belongs to whoever is signed in: each person has their own names in its storage. So nobody sees what the last
// one typed, and the same person finds it again after a sign-in that ended by itself.
const WHO = 'amanat.who'
let who = ''
try { who = window.sessionStorage.getItem(WHO) ?? '' } catch { /* nobody yet */ }
const mine = (key) => (who ? `${key}~${who}` : key)
const readAgain = new Set()

// person: a short name for whoever is signed in, '' for a visitor. What a visitor typed goes along when they sign in.
export function tabBelongsTo(person) {
  if (person === who) return
  const wasVisitor = !who
  who = person
  try {
    const tab = window.sessionStorage
    tab.setItem(WHO, who)
    for (const key of wasVisitor ? Object.keys(tab) : []) if (key.startsWith('amanat.') && key !== WHO && !key.includes('~')) { tab.setItem(mine(key), tab.getItem(key)); tab.removeItem(key) }
  } catch { /* nothing is kept, see below */ }
  readAgain.forEach((read) => read())
}
export const emptyTab = () => { try { window.sessionStorage.clear() } catch { /* nothing was kept */ } }

// A value kept in the browser and shared by every component that uses it.
// Private windows and full storage only mean that it is forgotten on reload.
export function stored(key, empty, storage = 'localStorage') {
  const listeners = new Set()
  const inTab = storage === 'sessionStorage'
  const name = () => (inTab ? mine(key) : key)
  let value = empty
  const read = () => { try { value = JSON.parse(window[storage].getItem(name())) ?? empty } catch { /* keep the value */ } }
  read()
  const set = (next) => {
    value = typeof next === 'function' ? next(value) : next
    try { window[storage].setItem(name(), JSON.stringify(value)) } catch { /* see above */ }
    listeners.forEach((tell) => tell())
  }
  if (inTab) readAgain.add(() => { read(); listeners.forEach((tell) => tell()) })
  const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell) }
  return { get: () => value, set, clear: () => set(empty), use: () => useSyncExternalStore(subscribe, () => value) }
}

const subscribeOnline = (tell) => {
  window.addEventListener('online', tell)
  window.addEventListener('offline', tell)
  return () => { window.removeEventListener('online', tell); window.removeEventListener('offline', tell) }
}
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine)
