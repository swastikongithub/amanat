import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from '../components/Toast.jsx'
import { ApiError, api } from './api.js'

const PART = 256 * 1024
const MAX_BYTES = 10 * 1024 * 1024

const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms) })
const backOnline = () => (navigator.onLine ? pause(1500) : new Promise((resolve) => { window.addEventListener('online', resolve, { once: true }) }))

// Sends a file in small parts. After a dropped connection it asks how far we got, and carries on from there.
export async function sendFile(stay, { file, type, area, lastDay }, onProgress) {
  if (file.size > MAX_BYTES) throw new ApiError(413, { code: 'too_large' })
  const { id } = await api(`/stays/${stay}/uploads`, { method: 'POST', body: { type, area, lastDay, size: file.size } })
  const address = `/stays/${stay}/uploads/${id}`
  let at = 0
  let faults = 0
  for (;;) {
    try {
      const res = await api(`${address}?at=${at}`, { method: 'PUT', part: file.slice(at, at + PART) })
      if (res.file) return res.file
      at = res.at
      faults = 0
      onProgress({ percent: Math.floor((at / file.size) * 100) })
    } catch (err) {
      const dropped = err.status === 0
      if (!dropped && err.code !== 'wrong_place' && err.status < 500) throw err
      if (!dropped && ++faults > 4) throw err
      onProgress({ percent: Math.floor((at / file.size) * 100), waiting: dropped })
      if (err.code !== 'wrong_place') await backOnline()
      try {
        at = (await api(address)).at
      } catch (again) {
        // The last part had arrived and only its answer was lost: the file is saved.
        if (again.status === 404 && at + PART >= file.size) return (await api(`/stays/${stay}`)).stay.files.find((f) => f.type === type && f.area === area && f.lastDay === lastDay)
        if (again.status !== 0) throw again
      }
    }
  }
}

// Its state is shown where it started. unseen: that place is still there, but in a sheet that is closed.
export function useUpload(stay, unseen = false) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const seen = useRef(true)
  useEffect(() => { seen.current = !unseen; return () => { seen.current = false } }, [unseen])
  const [progress, setProgress] = useState(null)
  const send = useMutation({
    networkMode: 'always',
    mutationFn: (chosen) => { setProgress({ percent: 0 }); return sendFile(stay, chosen, setProgress) },
    // Someone who has gone on would never see that it failed.
    onError: (_, { type, area }) => { if (!seen.current) toast(t('upload.away', { name: t(area ? `rooms.${area}.name` : `proof.types.${type}`) })) },
    onSettled: () => { setProgress(null); return client.invalidateQueries({ queryKey: ['stays'] }) },
  })
  return { progress, start: send.mutate, name: send.variables?.name, file: send.variables?.file, error: send.error, isPending: send.isPending, onlyPhotos: send.variables?.type === 'room_photo' }
}
