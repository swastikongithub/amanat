import { savedList } from './pgList.js'
import { stored } from './stored.js'

// The tour of Find a PG is for someone who has never been there: no mark, and no list from an earlier visit. Read once, before this visit leaves a list itself.
export const toured = stored('amanat.toured', false)
const isNew = !toured.get() && !savedList.get()

// Where it stands: 0 asks if someone wants it, then one number for each step, and null when it is over.
// It stays there while someone looks at another page, so that nobody loses the rest because they tried something.
export const place = { at: isNew ? 0 : null }

// Compare has no place on the list of a phone.
export const stepsOf = (isPhone) => ['pg', 'filter', 'search', ...(isPhone ? [] : ['compare']), 'deposit']
