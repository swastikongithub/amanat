import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Page } from '../components/Page.jsx'
import { PrivateImage } from '../components/PrivateImage.jsx'
import { RoomPhotoList } from '../components/RoomPhotoList.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { showDay } from '../lib/format.js'
import { ROOM_AREAS } from '../lib/stays.js'

const ORDER = [...ROOM_AREAS, 'other']

function Shots({ stay }) {
  const { t } = useTranslation()
  const [adding, setAdding] = useState(false)
  const photos = stay.files.filter((f) => f.type === 'room_photo').sort((a, b) => ORDER.indexOf(a.area) - ORDER.indexOf(b.area))
  return (
    <Page title={t('photos.title')}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1>{t('photos.title')}</h1>
        <button className="btn" onClick={() => setAdding(true)}>{t('photos.add')}</button>
      </div>
      <p className={photos.length ? 'mt-3' : 'lead mt-3'} aria-live="polite">{photos.length ? t('photos.text', { count: photos.length }) : t('photos.empty')}</p>
      {photos.length > 0 && (
        <ul className="shots mt-8">
          {photos.map((file, i) => {
            const name = t(`rooms.${file.area}.name`)
            return (
              <li key={file.id} className={i === 0 && photos.length > 2 ? 'wide' : undefined}>
                <PrivateImage stay={stay.id} file={file} alt={name} />
                <p>{t('photos.caption', { name, date: showDay(file.uploadedAt) })}</p>
              </li>
            )
          })}
        </ul>
      )}
      <p className="note mt-8">{t('photos.lastDay')}</p>
      {adding && <Sheet title={t('photos.add')} onClose={() => setAdding(false)}><RoomPhotoList stay={stay} areas={ORDER} /></Sheet>}
    </Page>
  )
}

export default function Photos() {
  const { t } = useTranslation()
  return <StudentOnly title={t('photos.title')}>{() => <StayPage title={t('photos.title')} failed={t('photos.notShown')}>{(stay) => <Shots stay={stay} />}</StayPage>}</StudentOnly>
}
