import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from './Icon.jsx'

const LAST = 6

// The 7 moments of a stay on one line, from the day someone paid to the day it comes back. On computers only: a phone has the list of dates.
// Dragging follows the finger, and settles on the nearest moment. A real slider lies unseen over the line, for the arrow keys and screen readers.
export function Timeline({ list, now, at, onChange }) {
  const { t } = useTranslation()
  // Where the finger holds it, 0 to 6. null: it stands at a moment.
  const [held, setHeld] = useState(null)
  const go = (to) => onChange(Math.max(0, Math.min(LAST, to)))
  const keys = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: LAST, PageUp: at + 1, PageDown: at - 1 }
  const drag = (e) => { const to = Number(e.target.value); setHeld(to); if (Math.round(to) !== at) go(Math.round(to)) }
  const names = { 0: t('deposit.rail.paid'), 3: t('deposit.rail.last'), 4: t('deposit.rail.due'), [now]: t('deposit.today') }
  // The moment that is shown gets its date, and its neighbours make room for it.
  if (at !== now) { delete names[at - 1]; delete names[at + 1]; names[at] = list[at].date }
  return (
    <div className="time">
      <div className="time-line">
        <input
          type="range" min={0} max={LAST} step="any" value={held ?? at} aria-label={t('deposit.move')} aria-valuetext={`${list[at].date}, ${list[at].text}`}
          onChange={drag} onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)} onBlur={() => setHeld(null)}
          onKeyDown={(e) => { if (e.key in keys) { e.preventDefault(); go(keys[e.key]) } }}
        />
        <div className="time-marks" aria-hidden="true">
          {list.map((_, i) => <i key={i} style={{ left: `${(i / LAST) * 100}%` }} />)}
          <b className={held == null ? undefined : 'held'} style={{ left: `${((held ?? at) / LAST) * 100}%` }} />
          {Object.entries(names).map(([i, name]) => <span key={i} className={Number(i) === at ? 'shown' : undefined} style={{ left: `${(i / LAST) * 100}%`, transform: `translateX(${(-i / LAST) * 100}%)` }}>{name}</span>)}
        </div>
      </div>
      <button type="button" className="pane square" aria-label={t('deposit.earlier')} aria-disabled={at === 0} onClick={() => go(at - 1)}><Icon name="back" /></button>
      <button type="button" className="pane square" aria-label={t('deposit.later')} aria-disabled={at === LAST} onClick={() => go(at + 1)}><Icon name="next" /></button>
    </div>
  )
}
