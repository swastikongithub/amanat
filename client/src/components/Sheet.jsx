import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

// A short job that opens over the page. The browser's own dialog handles Escape, focus and the backdrop.
export function Sheet({ title, onClose, wide, children }) {
  const { t } = useTranslation()
  const box = useRef(null)
  // A layout effect closes the dialog before it leaves the page, so the browser can give the focus back.
  useLayoutEffect(() => {
    const dialog = box.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={box} className={wide ? 'sheet wide' : 'sheet'} aria-label={title} tabIndex={-1}
      onCancel={(e) => { if (e.target === box.current) { e.preventDefault(); onClose() } }}
      onMouseDown={(e) => e.target === box.current && onClose()}
    >
      <div className="sheet-in">
        <div className="flex items-start justify-between gap-4">
          <h2>{title}</h2>
          <button className="lnk -mt-1" onClick={onClose}>{t('common.close')}</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
