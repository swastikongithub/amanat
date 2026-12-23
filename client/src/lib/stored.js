import { useSyncExternalStore } from 'react'

// A value kept in the browser and shared by every component that uses it.
// Private windows and full storage only mean that it is forgotten on reload.
export function stored(key, empty, storage = 'localStorage') {
  const listeners = new Set()
  let value = empty
  try { value = JSON.parse(window[storage].getItem(key)) ?? empty } catch { /* keep the empty value */ }
  const set = (next) => {
    value = typeof next === 'function' ? next(value) : next
    try { window[storage].setItem(key, JSON.stringify(value)) } catch { /* see above */ }
    listeners.forEach((tell) => tell())
  }
  const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell) }
  return { get: () => value, set, clear: () => set(empty), use: () => useSyncExternalStore(subscribe, () => value) }
}

const subscribeOnline = (tell) => {
  window.addEventListener('online', tell)
  window.addEventListener('offline', tell)
  return () => { window.removeEventListener('online', tell); window.removeEventListener('offline', tell) }
}
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine)
