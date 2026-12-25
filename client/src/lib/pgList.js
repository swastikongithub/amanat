import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { api } from './api.js'
import { narrow, readFilters } from './find.js'
import { stored } from './stored.js'

// Where someone was on Find a PG, in this tab. Links back to it keep the choices.
export const lastSearch = stored('amanat.find', '', 'sessionStorage')

// The last list that this browser saw, and when. It is what we still know without internet.
export const savedList = stored('amanat.list', null)

const AGAIN = 5000 // ms
const ORDERS = ['deposit', 'cost', 'walk', 'reviews']
const load = (filters) => {
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
  return { queryKey: ['pgs', query], queryFn: () => api(`/pgs?${query}`) }
}

// The list that Find a PG shows. Filters and order live in the address, so a search can be shared, and Back keeps it.
export function usePgList({ enabled = true } = {}) {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const asked = params.get('sort')
  const sort = ORDERS.includes(asked) ? asked : ''
  // The whole list in this order. Without filters, both are the same question and are asked once.
  const whole = useQuery({ ...load({ sort }), enabled })
  const complete = !!whole.data && whole.data.total === whole.data.pgs.length
  const list = useQuery({
    ...load({ ...filters, sort }), placeholderData: (last) => (complete ? narrow(whole.data, filters) : last), enabled,
    // When the fault is ours, it tries again by itself, as the page says.
    refetchInterval: ({ state: { error } }) => (error?.status >= 500 ? AGAIN : false),
  })
  const change = (part) => setParams((old) => {
    const next = new URLSearchParams(old)
    for (const [key, v] of Object.entries(part)) { if (v) next.set(key, v); else next.delete(key) }
    return next
  }, { replace: true, preventScrollReset: true })
  // known: the list answers these filters. If not, it is still the one from before.
  return { filters, sort, list, whole, known: list.isSuccess && (!list.isPlaceholderData || complete), change }
}

// Every PG with this name, without the other filters: for the bars of the cost, and to find a way out when nothing fits.
export const useAllPgs = (q, enabled) => useQuery({ ...load({ q }), enabled })
