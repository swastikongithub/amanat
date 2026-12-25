import { phone } from './phone.js'
import { stored } from './stored.js'

// Three PGs fit beside each other on a computer, two on a phone.
export const mostPicks = () => (phone.matches ? 2 : 3)
const picks = stored('amanat.compare', [])

export const usePicks = picks.use
export const getPicks = picks.get
export const setPicks = picks.set

// Choosing one more than there is room for lets go of the first one.
export const togglePick = ({ id, name }) => picks.set((list) =>
  list.some((p) => p.id === id) ? list.filter((p) => p.id !== id) : [...list, { id, name }].slice(-mostPicks()))
