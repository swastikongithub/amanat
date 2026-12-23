import { useState } from 'react'
import { CoverSheet } from './CoverSheet.jsx'
import { FileButton, PHOTOS_AND_PDF } from './FileButton.jsx'

// Picks a file. A photo first goes to the sheet where numbers can be covered. A PDF goes straight on.
export function AddProof({ type, upload, onSaved, ...button }) {
  const [photo, setPhoto] = useState(null)
  const send = (file) => { setPhoto(null); upload.start({ file, type }, { onSuccess: onSaved }) }
  return (
    <>
      <FileButton accept={PHOTOS_AND_PDF} disabled={upload.isPending} onFile={(file) => (file.type.startsWith('image/') ? setPhoto(file) : send(file))} {...button} />
      {photo && <CoverSheet file={photo} onDone={send} onClose={() => setPhoto(null)} />}
    </>
  )
}
