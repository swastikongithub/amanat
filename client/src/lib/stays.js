import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api.js'

export const ROOM_AREAS = ['room', 'wall', 'bed', 'desk', 'cupboard']

export const useStays = (options) => useQuery({ queryKey: ['stays'], queryFn: () => api('/stays'), ...options })

export function useSaveStay() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }) => (id ? api(`/stays/${id}`, { method: 'PATCH', body }) : api('/stays', { method: 'POST', body })),
    onSuccess: () => client.invalidateQueries({ queryKey: ['stays'] }),
  })
}

export function useSaveRent(stay) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ month, remove, ...body }) => api(`/stays/${stay}/rent/${month}`, remove ? { method: 'DELETE' } : { method: 'PUT', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['stays'] }),
  })
}

// Any change to what happened after living there: dates, cuts, photos, messages and refunds.
export function useCase(stay) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ method, path, body }) => api(`/stays/${stay}/${path}`, { method, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['stays'] }),
    // Only the answer may be lost, so look at what is really saved. The page says at once that it does not know.
    onError: () => { client.invalidateQueries({ queryKey: ['stays'] }) },
  })
}

// 24 letters, like every other ID here. crypto.randomUUID is missing on an address without https, such as a phone in a test.
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(16).padStart(2, '0')).join('')

export const toPaise = (rupees) => Math.round(Number(rupees) * 100)
export const isAmount = (text) => /^\d{1,6}(\.\d{1,2})?$/.test(text) && Number(text) > 0

export const hasPaper = (stay) => stay.files.some((f) => f.type === 'agreement' || f.type === 'police_form')
// Rent months whose screenshot or receipt is saved too.
export const withProof = (stay) => stay.payments.filter((p) => stay.files.some((f) => f.id === p.file))
export const MONTHS_NEEDED = 2
export const enoughProof = (stay) => stay.verification.status === 'proven' || (hasPaper(stay) && withProof(stay).length >= MONTHS_NEEDED)
export const filesDone = (stay) => Number(hasPaper(stay)) + Number(stay.files.some((f) => f.type === 'deposit_receipt'))
export const photosDone = (stay) => ROOM_AREAS.filter((area) => stay.files.some((f) => f.area === area)).length
