import { skyVars } from '../lib/skies.js'

export const Sky = ({ colours, slim }) =>
  <div className={slim ? 'sky slim' : 'sky'} style={colours && skyVars(colours)} aria-hidden="true" />
