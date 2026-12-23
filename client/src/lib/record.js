import { useSearchParams } from 'react-router'
import { stored } from './stored.js'

// Which record a student is looking at, when they lived in more than one PG.
const chosen = stored('amanat.record', null, 'sessionStorage')
export const chooseRecord = chosen.set

// The one in the address (an email leads there), then the one they chose, then the PG they moved into last.
export function useRecord(stays) {
  const [params] = useSearchParams()
  const id = chosen.use()
  const find = (x) => stays?.find((s) => s.id === x)
  return find(params.get('stay')) ?? find(id) ?? stays?.toSorted((a, b) => b.movedIn.localeCompare(a.movedIn))[0]
}
