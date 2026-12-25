import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api.js'

export const useSaveSettings = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body) => api('/me/settings', { method: 'PUT', body }),
    // Show the choice at once. If saving fails, asking the server again puts the old one back.
    onMutate: (body) => client.setQueryData(['me'], (me) => ({ ...me, user: { ...me.user, ...body } })),
    onSettled: () => client.invalidateQueries({ queryKey: ['me'] }),
  })
}

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api('/me'), staleTime: 5 * 60_000 })

export function useSignOut(staff) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api(staff ? '/auth/staff/signout' : '/auth/signout', { method: 'POST' }),
    // Nothing that belonged to this person may stay on a shared computer.
    onSuccess: () => { client.clear(); window.location.assign(staff ? '/staff/signin' : '/pgs') },
  })
}

// Both ways of signing in answer with the address to open next.
export const useSignIn = () => useMutation({
  mutationFn: ({ user, ...intent }) => api(user ? '/auth/dev' : '/auth/google/start', { method: 'POST', body: user ? { user, ...intent } : intent }),
  onSuccess: ({ url }) => window.location.assign(url),
  // What someone saved may wait for the internet. A sign-in may not: it says at once that it cannot start.
  networkMode: 'always',
})
