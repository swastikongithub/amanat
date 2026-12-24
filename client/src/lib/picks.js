import { stored } from './stored.js'

export const MOST = 3
const picks = stored('amanat.compare', [])

export const usePicks = picks.use
export const getPicks = picks.get
export const setPicks = picks.set

// Choosing a fourth PG lets go of the first one.
export const togglePick = ({ id, name }) => picks.set((list) =>
  list.some((p) => p.id === id) ? list.filter((p) => p.id !== id) : [...list, { id, name }].slice(-MOST))
