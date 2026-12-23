import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api.js'

export const useClaims = (enabled) => useQuery({ queryKey: ['owner', 'claims'], queryFn: () => api('/owner/claims'), enabled })
export const useOwnerPgs = (enabled = true) => useQuery({ queryKey: ['owner', 'pgs'], queryFn: () => api('/owner'), enabled, retry: false })

// Everything an owner sends. Afterwards the lists are read again.
export function useOwnerSend() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ path, body, part }) => api(`/owner${path}`, { method: 'POST', body, part }),
    onSuccess: () => Promise.all([['owner'], ['me']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}
