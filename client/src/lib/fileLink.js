import { useMutation } from '@tanstack/react-query'
import { useEffect } from 'react'
import { api } from './api.js'

// The server closes a private link after 5 minutes. A minute before that it is forgotten here, and the button asks for a new one.
const GOOD_FOR = 4 * 60_000

// shown: the picture is already on the page, so its link is not needed any more.
export function useFileLink(path, shown = false) {
  const open = useMutation({ mutationFn: () => api(path) })
  const { data, reset } = open
  useEffect(() => {
    if (!data || shown) return
    const end = setTimeout(reset, GOOD_FOR)
    return () => clearTimeout(end)
  }, [data, shown, reset])
  return open
}
