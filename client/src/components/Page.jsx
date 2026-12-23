import { useEffect } from 'react'

let shownAt = window.location.pathname
let moved = false

// Every page has one <main>. It gets the focus when someone moves to a new page, so that a keyboard
// or a screen reader starts there. A page that is still loading passes the focus on to the real one.
export function Page({ title, className = 'w page', children }) {
  useEffect(() => { document.title = `${title} · Amanat` }, [title])
  useEffect(() => {
    const isNew = shownAt !== window.location.pathname
    shownAt = window.location.pathname
    moved ||= isNew
    if (isNew || (moved && document.activeElement === document.body)) document.getElementById('main').focus({ preventScroll: true })
  }, [])
  return <main id="main" tabIndex={-1} className={className}>{children}</main>
}
