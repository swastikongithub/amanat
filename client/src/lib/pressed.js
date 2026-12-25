import { useSyncExternalStore } from 'react'
import { still } from './motion.js'

// The picture that someone pressed in a list grows into the glass of the PG's page, and Back returns it. The browser moves
// it, as one picture, so it costs a phone almost nothing. Only one picture on a page may have the name.
export const GLASS = 'pg-glass'
let pressed = ''
const listeners = new Set()
const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell) }
export const press = (where, id) => { pressed = `${where} ${id}`; listeners.forEach((tell) => tell()) }

// style={useGrows('card', pg.id)} on the picture, and {...grow('card', pg.id)} on its link.
export const useGrows = (where, id) => (useSyncExternalStore(subscribe, () => pressed === `${where} ${id}`) ? { viewTransitionName: GLASS } : undefined)
export const grow = (where, id) => ({ viewTransition: growing(), onClick: () => press(where, id) })

// Without reduced motion, and where the browser can do it. Otherwise the page is simply there, and its light rises.
export const growing = () => !still() && !!document.startViewTransition
