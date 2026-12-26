// How full the pane that is yours is on each screen of the sign-in. going: Google opens. It is full when you are in.
export const LIGHT = { start: 0.04, young: 0.04, age: 0.34, keep: 0.67, going: 0.9, in: 1 }

// Which screen the address asks for. The second step needs the answer of the first, so a link straight to it opens the first.
export function stepOf(params, adult) {
  const step = params.get('step')
  if (step === '2' && adult) return 'keep'
  return step === '1' || step === '2' || params.get('problem') === 'no_record' ? 'age' : 'start'
}

// The page they came from. The server takes 500 letters at most, and a long search in Hindi has more. Then Find a PG opens instead.
const LONGEST = 500
export const nextOf = (params) => { const next = params.get('next'); return next && next.length <= LONGEST ? next : undefined }

// Where somebody goes who is in. Anyone can write an address, so only a path of this site counts, and never the sign-in itself.
export function wayOf(params, origin) {
  const next = params.get('next')
  let url
  try { url = new URL(next?.startsWith('/') ? next : '/me', origin) } catch { return '/me' }
  return url.origin === origin && !url.pathname.startsWith('//') && url.pathname !== '/signin' ? url.pathname + url.search + url.hash : '/me'
}

// What the server puts in the address when signing in did not work, and what we say about it.
// "google" can be a fault of Google or of ours, so the words blame nobody.
export const PROBLEMS = { expired: 'expired', cancelled: 'cancelled', google: 'failed', blocked: 'blocked', not_staff: 'not_staff', no_record: 'noRecord' }

// The words for what went wrong last: a request that failed just now, or what the address says. Nothing if all is well.
export function wrongOf(error, problem) {
  if (error) return error.status === 0 ? 'signin.offline' : error.status === 429 ? 'common.tooMany' : ['google_off', 'google_elsewhere'].includes(error.code) ? `signin.${error.code}` : 'signin.failed'
  return PROBLEMS[problem] && `signin.${PROBLEMS[problem]}`
}

// Where the pane stands. `column` is the column of text: left and width, in css pixels like everything here. `ground` is the waterline.
export function paneOf({ step, ground, column, phone }) {
  const wide = phone ? (step === 'keep' ? 56 : 76) : Math.min(164, column.width * 0.1235)
  const left = phone ? column.left + column.width - wide : column.left + column.width * 0.7455
  return { left, width: wide, ground, tall: Math.min(ground * 0.7, wide * 4), most: wide }
}
