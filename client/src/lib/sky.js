import { SKIES, ownSky } from './skies.js'

// The sky for each of the 7 moments of a stay: paid, living there, notice, last day, due, late, back.
export const BY_DATE = ['Soft morning', 'Soft morning', 'Soft morning', 'Dusk', 'Dusk', 'Ember', 'Morning']

// Late is always Ember, whatever someone picked. A name that no longer exists counts as "By date".
export function pickSky(background, name) {
  if (name === 'Ember') return SKIES.Ember
  if (background?.name === 'My colours') return ownSky(background.colours)
  return SKIES[background?.name] ?? SKIES[name]
}
