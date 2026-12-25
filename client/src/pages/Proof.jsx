import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AddProof } from '../components/AddProof.jsx'
import { Button } from '../components/Button.jsx'
import { Field } from '../components/Field.jsx'
import { Night } from '../components/Night.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { AskOwner, LockedNote, Looks, ProofState } from '../components/ProofState.jsx'
import { PrivateImage, useFileLink } from '../components/PrivateImage.jsx'
import { Sheet, useLast } from '../components/Sheet.jsx'
import { StayPage, StudentOnly } from '../components/StudentOnly.jsx'
import { toast } from '../components/Toast.jsx'
import { UploadStatus } from '../components/UploadStatus.jsx'
import { api } from '../lib/api.js'
import { showDay, showMonth } from '../lib/format.js'
import { useUpload } from '../lib/upload.js'

const TYPES = ['agreement', 'deposit_receipt', 'rent_payment', 'police_form', 'owner_chat']

function ViewFile({ stay, file, open, onClose }) {
  const { t } = useTranslation()
  const name = t(`proof.types.${file.type}`)
  const { data, isError } = useFileLink(stay, file)
  return (
    <Sheet title={name} open={open} onClose={onClose} wide>
      {isError && <p role="alert" className="err mt-5">{t('proof.linkFailed')}</p>}
      {file.kind === 'image' ? <PrivateImage stay={stay} file={file} alt={name} className="full-pic mt-5" />
        : data && <a className="btn mt-5" href={data.url} target="_blank" rel="noreferrer">{t('proof.openPdf')}</a>}
      <p className="s mt-3">{t('proof.openNote')}</p>
    </Sheet>
  )
}

function Files({ stay }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const upload = useUpload(stay.id)
  const [type, setType] = useState(TYPES[0])
  const [open, setOpen] = useState(null)
  const last = useLast(open)
  const change = useMutation({
    mutationFn: ({ file, undo }) => api(`/stays/${stay.id}/files/${file.id}${undo ? '/restore' : ''}`, { method: undo ? 'POST' : 'DELETE' }),
    onSuccess: (_, { file, undo }) => { if (!undo) toast(t('proof.deleted'), () => change.mutateAsync({ file, undo: true })); return client.invalidateQueries({ queryKey: ['stays'] }) },
  })
  const files = stay.files.filter((f) => f.type !== 'room_photo')
  return (
    <Page title={t('proof.title')}>
      <div className="two split">
        <div>
          <h1>{t('proof.title')}</h1>
          <LockedNote stay={stay} />
          <ProofState stay={stay} />
          <section className="mt-8">
            <h2>{t('proof.add')}</h2>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <Field className="flex-[1_1_260px]" label={t('proof.what')} as="select" value={type} onChange={(e) => setType(e.target.value)} options={TYPES.map((k) => [k, t(`proof.types.${k}`)])} />
              <AddProof as={Button} type={type} upload={upload}>{t('proof.choose')}</AddProof>
            </div>
            <p className="s mt-3">{t('proof.hint')}</p>
            <UploadStatus upload={upload} label={t(`proof.types.${type}`)} />
          </section>
          {change.isError && <p role="alert" className="err mt-6">{t(change.error.code === 'locked' ? 'share.locked' : 'settings.failed')}</p>}
          {files.length ? (
            <ul className="mt-10">
              {files.map((file) => {
                const month = stay.payments.find((p) => p.file === file.id)?.month
                const name = month ? t('proof.rentOf', { month: showMonth(month) }) : t(`proof.types.${file.type}`)
                return (
                  <li key={file.id} className="file">
                    <div><h3>{name}</h3><p className="s">{t('proof.added', { kind: t(`proof.kind.${file.kind}`), date: showDay(file.uploadedAt) })}</p></div>
                    <div className="flex gap-2">
                      <Pane arrow="next" aria-label={t('proof.viewLabel', { name })} onClick={() => setOpen(file)}>{t('proof.view')}</Pane>
                      <Pane aria-label={t('proof.deleteLabel', { name })} busy={change.isPending && change.variables.file.id === file.id} onClick={() => change.mutate({ file })}>{t('proof.delete')}</Pane>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : <p className="lead mt-10">{t('proof.empty')}</p>}
          <AskOwner stay={stay} />
        </div>
        <Night label={t('proof.who')}>
          <h2 className="text-part">{t('proof.who')}</h2>
          <p className="lead mt-1">{t(stay.verification.status === 'none' ? 'proof.whoText' : 'proof.whoChecks')}</p>
          <hr className="night-line" />
          <h2 className="text-part">{t('proof.looked')}</h2>
          <Looks most={3} />
        </Night>
      </div>
      {last && <ViewFile stay={stay.id} file={last} open={!!open} onClose={() => setOpen(null)} />}
    </Page>
  )
}

export default function Proof() {
  const { t } = useTranslation()
  return <StudentOnly title={t('proof.title')}>{() => <StayPage title={t('proof.title')} failed={t('proof.failed')}>{(stay) => <Files stay={stay} />}</StayPage>}</StudentOnly>
}
