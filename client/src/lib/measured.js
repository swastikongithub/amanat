import { useLayoutEffect, useState } from 'react'

// Numbers that read() takes from these elements. They are measured in the same frame in which the content (key) changes, so that
// the glass is never painted at an old place. Until then it is null.
export function useMeasured(refs, read, key) {
  const [seen, setSeen] = useState(null)
  useLayoutEffect(() => {
    const parts = refs.map((ref) => ref.current)
    const look = () => setSeen((old) => {
      const now = { key, ...read(...parts) }
      return old && Object.keys(now).every((name) => old[name] === now[name]) ? old : now
    })
    look()
    const watch = new ResizeObserver(look)
    parts.forEach((part) => watch.observe(part))
    return () => watch.disconnect()
  }, [key])
  return seen?.key === key && seen.width ? seen : null
}

// How much larger someone has set the text in the browser.
export const textScale = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
