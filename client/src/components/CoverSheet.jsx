import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button.jsx'
import { Pane } from './Pane.jsx'
import { Sheet } from './Sheet.jsx'

const inside = (v, most = 1) => Math.max(0, Math.min(most, v))
const STEP = 0.02
const START = { x: 0.3, y: 0.44, w: 0.4, h: 0.08 }

// Paints over the chosen parts, then makes a new picture. The numbers under a box are not in it any more.
async function paint(file, boxes) {
  const picture = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = picture.width
  canvas.height = picture.height
  const pen = canvas.getContext('2d')
  pen.drawImage(picture, 0, 0)
  for (const b of boxes) pen.fillRect(Math.floor(b.x * picture.width), Math.floor(b.y * picture.height), Math.ceil(b.w * picture.width), Math.ceil(b.h * picture.height))
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.92) })
  return new File([blob], file.name, { type: 'image/jpeg' })
}

export function CoverSheet({ file, open, onDone, onClose }) {
  const { t } = useTranslation()
  const [url, setUrl] = useState()
  const [boxes, setBoxes] = useState([])
  const [broken, setBroken] = useState(false)
  const [saving, setSaving] = useState(false)
  const area = useRef(null)
  const from = useRef(null)

  useEffect(() => {
    const made = URL.createObjectURL(file)
    setUrl(made)
    return () => URL.revokeObjectURL(made)
  }, [file])

  const place = (e) => {
    const box = area.current.getBoundingClientRect()
    return { x: inside((e.clientX - box.left) / box.width), y: inside((e.clientY - box.top) / box.height) }
  }
  const down = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    area.current.setPointerCapture(e.pointerId)
    from.current = place(e)
    setBoxes((all) => [...all, { ...from.current, w: 0, h: 0 }])
  }
  const move = (e) => {
    if (!from.current) return
    const [a, b] = [from.current, place(e)]
    setBoxes((all) => [...all.slice(0, -1), { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }])
  }
  const up = () => {
    if (!from.current) return
    from.current = null
    // A tap without a drag covers nothing.
    setBoxes((all) => all.filter((b) => b.w > 0.01 && b.h > 0.005))
  }
  const keys = (i) => (e) => {
    const [dx, dy] = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[e.key] ?? []
    if (e.key === 'Delete' || e.key === 'Backspace') setBoxes((all) => all.filter((_, j) => j !== i))
    else if (dx === undefined) return
    else setBoxes((all) => all.map((b, j) => (j !== i ? b : e.shiftKey
      ? { ...b, w: Math.max(STEP, inside(b.w + dx, 1 - b.x)), h: Math.max(STEP, inside(b.h + dy, 1 - b.y)) }
      : { ...b, x: inside(b.x + dx, 1 - b.w), y: inside(b.y + dy, 1 - b.h) })))
    e.preventDefault()
  }
  const save = async () => {
    setSaving(true)
    try {
      onDone(boxes.length ? await paint(file, boxes) : file)
    } catch {
      setBroken(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet title={t('cover.title')} open={open} onClose={onClose} wide>
      <p className="mt-2 text-soft">{t('cover.text')}</p>
      <div className="cover mt-4">
        <div ref={area} className="cover-in" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {url && <img src={url} alt={t('cover.photo')} draggable={false} onError={() => setBroken(true)} />}
          {boxes.map((b, i) => (
            <button
              key={i} type="button" aria-label={t('cover.box', { n: i + 1 })} onKeyDown={keys(i)}
              style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
            />
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Pane onClick={() => setBoxes((all) => [...all, START])}>{t('cover.addBox')}</Pane>
        {boxes.length > 0 && <Pane onClick={() => setBoxes((all) => all.slice(0, -1))}>{t('cover.undo')}</Pane>}
      </div>
      <div className="sheet-end">
        {broken ? <p role="alert" className="err">{t('cover.failed')}</p>
          : <Button type="button" busy={saving} onClick={save}>{boxes.length === 0 ? t('cover.none') : boxes.length === 1 ? t('cover.saveOne') : t('cover.save', { count: boxes.length })}</Button>}
      </div>
    </Sheet>
  )
}
