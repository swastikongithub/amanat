import { useRef } from 'react'

export const PHOTOS = 'image/jpeg,image/png,image/webp'
export const PHOTOS_AND_PDF = `${PHOTOS},application/pdf`

export function FileButton({ accept, onFile, label, children, ...button }) {
  const input = useRef(null)
  return (
    <>
      <button type="button" aria-label={label} {...button} onClick={() => input.current.click()}>{children}</button>
      <input ref={input} type="file" accept={accept} hidden aria-label={label ?? children} onChange={(e) => { const [file] = e.target.files; e.target.value = ''; if (file) onFile(file) }} />
    </>
  )
}
