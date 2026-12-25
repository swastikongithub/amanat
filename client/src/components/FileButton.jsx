import { useRef } from 'react'
import { Pane } from './Pane.jsx'

export const PHOTOS = 'image/jpeg,image/png,image/webp'
export const PHOTOS_AND_PDF = `${PHOTOS},application/pdf`

// Opens the browser's own way to choose a file. A pane, or `as` a main button or a row.
export function FileButton({ as: Control = Pane, accept, onFile, label, children, ...control }) {
  const input = useRef(null)
  return (
    <>
      <Control type="button" aria-label={label} {...control} onClick={() => input.current.click()}>{children}</Control>
      <input ref={input} type="file" accept={accept} hidden aria-label={label ?? children} onChange={(e) => { const [file] = e.target.files; e.target.value = ''; if (file) onFile(file) }} />
    </>
  )
}
