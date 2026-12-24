import { useId } from 'react'

// busy: it is working. Its words and its width stay, a line moves under them, and a second press does nothing.
// notYet: what has to happen first, in words. They stand beside the button, which can still be reached, so that everyone can read why.
export function Button({ busy, notYet, className = 'btn', onClick, ...button }) {
  const why = useId()
  const off = !!(busy || notYet)
  return (
    <>
      <button className={className} aria-busy={busy || undefined} aria-disabled={off || undefined} aria-describedby={notYet ? why : undefined} onClick={off ? (e) => e.preventDefault() : onClick} {...button} />
      {notYet && <p id={why} className="s">{notYet}</p>}
    </>
  )
}
