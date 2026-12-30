import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { phone } from '../lib/phone.js'
import { Icon } from './Icon.jsx'
import { useWaits } from './Toast.jsx'

const OWN_TOUCH = 'textarea, input[type=range], .cover-in' // things in a sheet that a finger moves by itself
const FAR = 0.35 // of its height: from here on, letting go closes it
const FAST = 0.4 // px in a ms: a flick closes it from anywhere

// The sheet under a finger. While it is down, the sheet is the finger. When it lifts, the sheet goes on at the same speed.
function follow(box, close) {
  let start, speed, last, held
  const at = () => new DOMMatrix(getComputedStyle(box).transform).f
  const put = (y) => {
    held = true
    box.style.transition = 'none'
    box.style.transform = `translateY(${y}px)`
    // The page gets lighter with the sheet. The first value is for the length: without it the light would come late.
    box.style.setProperty('--dim', '0s')
    box.style.setProperty('--shown', Math.min(1, 1 - y / box.offsetHeight))
  }
  const down = (e) => {
    // A sheet can hold another sheet. A finger on the inner one moves only that one.
    if (e.touches.length > 1 || !phone.matches || e.target.closest('dialog') !== box || e.target.closest(OWN_TOUCH)) return
    const [{ clientX: x, clientY: y }] = e.touches
    start = { x, y, from: at() }
    // It can be caught while it is still opening.
    if (start.from) put(start.from)
    speed = 0
    last = null
  }
  const move = (e) => {
    if (!start) return
    const [{ clientX: x, clientY: y }] = e.touches
    const [dx, dy] = [x - start.x, y - start.y]
    if (!last) {
      if (!dx && !dy) return
      const scrolls = box.scrollTop > 0 || (dy < 0 && box.scrollHeight > box.clientHeight)
      // Sideways, or reading further down: that is not for us.
      if (Math.abs(dx) > Math.abs(dy) || (scrolls && start.from < 1)) { start = null; return }
      // A phone tells about the first few pixels all at once. Beginning here, the sheet does not jump.
      start.y = y
      last = { y, at: e.timeStamp }
    }
    e.preventDefault()
    const gone = e.timeStamp - last.at
    if (gone > 0) { speed = 0.6 * ((y - last.y) / gone) + 0.4 * speed; last = { y, at: e.timeStamp } }
    const to = start.from + y - start.y
    // Upwards there is nothing more: it gives way a little, less and less.
    put(to < 0 ? -40 * (1 - 1 / (1 - to / 80)) : to)
  }
  const up = (e) => {
    if (!held) return
    // A finger that stopped before it lifted has no speed.
    if (!start || !last || e.timeStamp - last.at > 80) speed = 0
    const [height, y] = [box.offsetHeight, at()]
    const closes = start && last && e.type === 'touchend' && speed > -0.1 && y > 0 && (speed > FAST || y > height * FAR)
    if (closes) {
      box.style.setProperty('--leave', `${Math.min(250, Math.max(80, (height - y) / Math.max(speed, 1.6)))}ms`)
      box.style.setProperty('--curve', 'linear')
    }
    start = held = null
    box.style.transition = box.style.transform = ''
    for (const name of ['--dim', '--shown']) box.style.removeProperty(name)
    if (closes) close()
  }
  // Not through React, which listens in a way that cannot keep the page from scrolling.
  const all = { touchstart: down, touchmove: move, touchend: up, touchcancel: up }
  for (const [name, run] of Object.entries(all)) box.addEventListener(name, run, { passive: name !== 'touchmove' })
  return () => { for (const [name, run] of Object.entries(all)) box.removeEventListener(name, run) }
}

// The dark behind a sheet is made anew each time it goes to the top. This tells the new one where the last one was.
const keepDim = (dialog) => dialog.style.setProperty('--from', getComputedStyle(dialog, '::backdrop').opacity)

// Safari and Firefox take a dialog off the screen the moment it closes, before it can move. There it closes at once too,
// so the page works and has the focus again, and only its picture stays on top, as a popover, until it has gone.
function leave(dialog) {
  if (CSS.supports('overlay', 'auto') || !dialog.showPopover) return dialog.close()
  keepDim(dialog)
  // Giving the focus back looks at the styles. Without this the sheet would be gone by then, with nothing left to move.
  dialog.style.display = 'block'
  dialog.close()
  const focused = document.activeElement
  dialog.inert = true
  dialog.popover = 'manual'
  dialog.showPopover()
  dialog.style.display = ''
  if (document.activeElement !== focused) focused.focus({ preventScroll: true })
  const moves = dialog.getAnimations()
  // Opened again before it had gone: then it is not a popover any more, or these moves are not the last ones.
  Promise.allSettled(moves.map((move) => move.finished)).then(() => {
    if (!dialog.open && dialog.getAnimations().every((move) => move.playState === 'finished')) dialog.popover = null
  })
}

// A short job that opens over the page. The browser's own dialog handles Escape, focus and the backdrop.
// Keep it on the page and change `open`: then what was typed is still there when it opens again.
// bare: it has no title that can be seen, and brings its own way to close.
export function Sheet({ title, open, onClose, wide, bare, className = '', children }) {
  const { t } = useTranslation()
  const box = useRef(null)
  const waits = useWaits()
  const [used, setUsed] = useState(open)
  if (open && !used) setUsed(true)
  const close = useRef(onClose)
  useLayoutEffect(() => { close.current = onClose })

  // A layout effect opens it inside the tap, so a phone may show the keyboard, and closes it before it leaves the page, so the focus can go back.
  useLayoutEffect(() => {
    const dialog = box.current
    if (!open) return
    const pressed = document.activeElement
    const { left, width, top, height } = pressed.getBoundingClientRect()
    for (const name of ['--leave', '--curve', '--from']) dialog.style.removeProperty(name)
    // Still on its way out: it turns around from there.
    if (dialog.popover) { keepDim(dialog); dialog.popover = null }
    dialog.showModal()
    // In the middle of a computer it grows from what was pressed.
    dialog.style.transformOrigin = pressed === document.body ? '' : `${left + width / 2 - dialog.offsetLeft}px ${top + height / 2 - dialog.offsetTop}px`
    ;(dialog.querySelector('[data-first]') ?? dialog).focus()
    return () => leave(dialog)
  }, [open])

  useEffect(() => follow(box.current, () => close.current()), [])

  // The keyboard of a phone lies over the page. The sheet stands on it. An iPhone also slides the page up behind the keyboard:
  // then the top of the screen is not the top of the page, and the sheet needs to know where it is and how high the room is.
  useEffect(() => {
    const view = window.visualViewport
    if (!open || !view) return
    const { style } = box.current
    const fit = () => {
      const zoomed = view.scale > 1
      // Only a keyboard takes this much. iOS 26 can keep a few pixels of offsetTop after it has gone.
      const keyboard = !zoomed && document.documentElement.clientHeight - view.height > 100
      style.setProperty('--covered', `${zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))}px`)
      for (const [name, value] of [['--above', view.offsetTop], ['--room', view.height]]) {
        if (keyboard) style.setProperty(name, `${Math.round(value)}px`)
        else style.removeProperty(name)
      }
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => { view.removeEventListener('resize', fit); view.removeEventListener('scroll', fit) }
  }, [open])

  // The bar for scrolling belongs to the dialog too, so look at the place, not only at what was pressed.
  const outside = (e) => {
    const { left, right, top, bottom } = box.current.getBoundingClientRect()
    return e.target === box.current && (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
  }
  return (
    <dialog
      ref={box} className={`sheet ${wide ? 'wide' : ''} ${className}`} aria-label={title} tabIndex={-1} inert={!open}
      onCancel={(e) => { if (e.target === box.current) { e.preventDefault(); onClose() } }}
      onClose={(e) => e.target === box.current && open && !box.current.open && onClose()}
      onMouseDown={(e) => outside(e) && onClose()}
    >
      {used && (
        <div className="sheet-in">
          {!bare && (
            <div className="sheet-top">
              <h2>{title}</h2>
              <button type="button" className="shut" aria-label={t('common.close')} onClick={onClose}><Icon name="close" /></button>
            </div>
          )}
          {/* The message of the page lies under the sheet. */}
          {waits && <p role="status" className="s mt-4">{t('common.waits')}</p>}
          {children}
        </div>
      )}
    </dialog>
  )
}

// Something the page may change while a sheet is saving or closing. In the sheet it stands still until it opens again.
export function useStill(value, still) {
  const [kept, setKept] = useState(value)
  if (!still && value !== kept) setKept(value)
  return still ? kept : value
}

// What a sheet is about, also while it closes and the page has already forgotten it.
export function useLast(value) {
  const [last, setLast] = useState(value)
  if (value && value !== last) setLast(value)
  return value ?? last
}
