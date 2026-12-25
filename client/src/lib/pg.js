import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api.js'
import { savedList } from './pgList.js'

const named = (id) => (pg) => pg.id === id

// What a list of this visit already says about a PG.
const fromLists = (client, id) => client.getQueriesData({ queryKey: ['pgs'] }).flatMap(([, list]) => list?.pgs ?? []).find(named(id))

// One PG. known: what can be shown at once. whole: everything has arrived, not only what a list says.
// Without internet, the last list that this browser saved is better than nothing. Then savedAt says how old it is.
export function usePg(id) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['pg', id],
    queryFn: () => api(`/pgs/${id}`),
    placeholderData: () => { const pg = fromLists(client, id); return pg && { pg } },
  })
  // After the first try that fails, not after the last one.
  const offline = query.failureReason?.status === 0
  const now = query.data?.pg ?? (offline ? fromLists(client, id) : undefined)
  const list = savedList.get()
  const old = !now && offline ? list?.pgs.find(named(id)) : undefined
  return { ...query, known: now ?? old, savedAt: old && list.at, whole: query.isSuccess && !query.isPlaceholderData }
}
