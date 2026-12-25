import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api.js'
import { emptyTab, tabBelongsTo } from './stored.js'

export const useSaveSettings = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body) => api('/me/settings', { method: 'PUT', body }),
    // Show the choice at once. If saving fails, asking the server again puts the old one back.
    onMutate: (body) => client.setQueryData(['me'], (me) => ({ ...me, user: { ...me.user, ...body } })),
    onSettled: () => client.invalidateQueries({ queryKey: ['me'] }),
  })
}

// A short name for a person in the storage of this tab. Their email does not belong there.
const shortName = (user) => (user ? [...user.email].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36) : '')
const askMe = async () => { const me = await api('/me'); tabBelongsTo(shortName(me.user)); return me }
export const useMe = () => useQuery({ queryKey: ['me'], queryFn: askMe, staleTime: 5 * 60_000 })

export const useSignOut = (staff) => useMutation({
  mutationFn: () => api(staff ? '/auth/staff/signout' : '/auth/signout', { method: 'POST' }),
  // Nothing that belonged to this person may stay on a shared computer. The next page is a new one, which forgets every answer of
  // the server. This page keeps them until it is gone, because it still stands on the screen.
  onSuccess: () => { if (!staff) emptyTab(); window.location.assign(staff ? '/staff/signin' : '/pgs') },
  // Nobody may walk away and be signed out later. Without internet it says at once that it did not work.
  networkMode: 'always',
})

// Both ways of signing in answer with the address to open next.
export const useSignIn = () => useMutation({
  mutationFn: ({ user, ...intent }) => api(user ? '/auth/dev' : '/auth/google/start', { method: 'POST', body: user ? { user, ...intent } : intent }),
  onSuccess: ({ url }) => window.location.assign(url),
  // What someone saved may wait for the internet. A sign-in may not: it says at once that it cannot start.
  networkMode: 'always',
})
