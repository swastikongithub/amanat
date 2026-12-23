import { SKIES } from './skies.js'
import { stored } from './stored.js'

// The sky for each of the 7 moments of a stay.
export const BY_DATE = ['First light', 'Sky', 'Lilac', 'Deep sky', 'Dusk', 'Ember', 'Clear']

// The moment that someone is looking at on My deposit. The header above it follows.
export const looking = stored('amanat.looking', null, 'sessionStorage')

// Late is always Ember, whatever someone picked.
export function pickSky(background, name) {
  if (name === 'Ember' || !background || background.name === 'By date') return SKIES[name] ?? SKIES.Sky
  return background.name === 'My colours' ? background.colours : SKIES[background.name]
}
