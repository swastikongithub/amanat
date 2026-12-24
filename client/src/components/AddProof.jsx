import { useState } from 'react'
import { CoverSheet } from './CoverSheet.jsx'
import { FileButton, PHOTOS_AND_PDF } from './FileButton.jsx'

// Picks a file. A photo first goes to the sheet where numbers can be covered. A PDF goes straight on.
export function AddProof({ type, upload, onSaved, ...button }) {
  const [photo, setPhoto] = useState({ turn: 0 })
  const close = () => setPhoto({ ...photo, open: false })
  const send = (file) => { close(); upload.start({ file, type }, { onSuccess: onSaved }) }
  const pick = (file) => (file.type.startsWith('image/') ? setPhoto({ file, open: true, turn: photo.turn + 1 }) : send(file))
  return (
    <>
      <FileButton accept={PHOTOS_AND_PDF} busy={upload.isPending} onFile={pick} {...button} />
      {photo.file && <CoverSheet key={photo.turn} file={photo.file} open={photo.open} onDone={send} onClose={close} />}
    </>
  )
}
