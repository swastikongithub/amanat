import { useEffect, useId, useState } from 'react'
import { SECONDS, still } from '../lib/motion.js'

// busy: it is working. Light fills it from below, its words and its width stay, and a second press does nothing.
// notYet: what has to happen first, in words. They stand beside the button, which can still be reached, so that everyone can read why.
export function Button({ busy, notYet, className = 'btn', onClick, children, ...button }) {
  const why = useId()
  const off = !!(busy || notYet)
  // Afterwards the light goes down again before it leaves the page.
  const [lit, setLit] = useState(false)
  if (busy && !lit) setLit(true)
  useEffect(() => {
    if (busy || !lit) return
    const end = setTimeout(() => setLit(false), still() ? 0 : SECONDS.mid * 1000)
    return () => clearTimeout(end)
  }, [busy, lit])
  return (
    <>
      <button className={className} aria-busy={busy || undefined} aria-disabled={off || undefined} aria-describedby={notYet ? why : undefined} onClick={off ? (e) => e.preventDefault() : onClick} {...button}>
        {children}
        {(busy || lit) && <span className="lit" aria-hidden="true">{children}</span>}
      </button>
      {notYet && <p id={why} className="s">{notYet}</p>}
    </>
  )
}
