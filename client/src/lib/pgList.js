import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { api } from './api.js'
import { readFilters } from './find.js'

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
  const list = useQuery({ ...load({ ...filters, sort }), placeholderData: keepPreviousData, enabled })
  const change = (part) => setParams((old) => {
    const next = new URLSearchParams(old)
    for (const [key, v] of Object.entries(part)) { if (v) next.set(key, v); else next.delete(key) }
    return next
  }, { replace: true, preventScrollReset: true })
  return { filters, sort, list, change }
}

// Every PG with this name, without the other filters: for the bars of the cost, and to find a way out when nothing fits.
export const useAllPgs = (q, enabled) => useQuery({ ...load({ q }), enabled })
