import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api.js'
import { useMe } from './session.js'

// The same rounding as on the server.
export const averageOf = (scores) => (Math.floor((scores.reduce((a, b) => a + b, 0) / scores.length) * 10 + 0.5 + 1e-9) / 10).toFixed(1)

// My reviews, and the questions that I can answer. Nothing to ask for while reviews are switched off.
export function useMyReviews() {
  const { data: me } = useMe()
  return useQuery({ queryKey: ['my-reviews'], queryFn: () => api('/me/reviews'), enabled: !!me?.user && me.ratings })
}

export function useChangeReview() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ path, method = 'POST', body }) => api(path, { method, body }),
    onSuccess: () => Promise.all(['my-reviews', 'stays', 'pg'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  })
}
