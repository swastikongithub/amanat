import { useTranslation } from 'react-i18next'
import { useUpload } from '../lib/upload.js'
import { FileButton, PHOTOS } from './FileButton.jsx'
import { PrivateImage } from './PrivateImage.jsx'
import { UploadStatus } from './UploadStatus.jsx'

function Row({ stay, area, heading: Name, unseen }) {
  const { t } = useTranslation()
  const upload = useUpload(stay.id, unseen)
  const photo = stay.files.find((f) => f.area === area)
  const name = t(`rooms.${area}.name`)
  const text = t(photo ? 'start.again' : 'start.addPhoto')
  return (
    <li className="file">
      <div className="flex items-center gap-4">
        {photo && <PrivateImage stay={stay.id} file={photo} alt="" className="pic h-16.5 w-22 shrink-0" />}
        <div><Name>{name}</Name><p className="s">{t(`rooms.${area}.hint`)}</p></div>
      </div>
      <FileButton accept={PHOTOS} busy={upload.isPending} label={`${text}: ${name}`} onFile={(file) => upload.start({ file, type: 'room_photo', area })}>{text}</FileButton>
      {(upload.progress || upload.error) && <div className="w-full"><UploadStatus upload={upload} label={name} /></div>}
    </li>
  )
}

export const RoomPhotoList = ({ stay, areas, heading = 'h3', unseen }) => (
  <ul className="mt-5">{areas.map((area) => <Row key={area} stay={stay} area={area} heading={heading} unseen={unseen} />)}</ul>
)
