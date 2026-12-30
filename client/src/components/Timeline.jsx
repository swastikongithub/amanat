import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from './Icon.jsx'

const LAST = 6

// The 7 moments of a stay on one line, from the day someone paid to the day it comes back. On computers only: a phone has the list of dates.
// Dragging follows the finger, and settles on the nearest moment. A real slider lies unseen over the line, for the arrow keys and screen readers.
export function Timeline({ list, now, at, onChange }) {
  const { t } = useTranslation()
  // Where the finger holds it, 0 to 6. null: it stands at a moment.
  const [held, setHeld] = useState(null)
  // Firefox sends the last place of the finger once more after it has let go.
  const down = useRef(false)
  const letGo = () => { down.current = false; setHeld(null) }
  const go = (to) => onChange(Math.max(0, Math.min(LAST, to)))
  const keys = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: LAST, PageUp: at + 1, PageDown: at - 1 }
  const drag = (e) => { const to = Number(e.target.value); if (down.current) setHeld(to); if (Math.round(to) !== at) go(Math.round(to)) }
  const names = { 0: t('deposit.rail.paid'), 3: t('deposit.rail.last'), 4: t('deposit.rail.due'), [now]: t('deposit.today') }
  // The moment that is shown gets its date, and its neighbours make room for it. Today always keeps its name.
  if (at !== now) {
    for (const i of [at - 1, at + 1]) if (i !== now) delete names[i]
    names[at] = at === LAST ? t('deposit.rail.back') : list[at].date
  }
  // A name stands under its mark. Only the first and the last one, and a long date beside today, stand at one side of it.
  const back = (i, name) => (i === 0 ? 0 : i === LAST ? -100 : name.length < 17 || Math.abs(i - now) !== 1 ? -50 : i > now ? 0 : -100)
  return (
    <div className="time">
      <div className="time-line">
        <input
          type="range" min={0} max={LAST} step="any" value={held ?? at} aria-label={t('deposit.move')} aria-valuetext={`${list[at].date}, ${list[at].text}`}
          onChange={drag} onPointerDown={() => { down.current = true }} onPointerUp={letGo} onPointerCancel={letGo} onBlur={letGo}
          onKeyDown={(e) => { if (e.key in keys) { e.preventDefault(); go(keys[e.key]) } }}
        />
        <div className="time-marks" aria-hidden="true">
          {list.map((_, i) => <i key={i} style={{ left: `${(i / LAST) * 100}%` }} />)}
          <b className={held == null ? undefined : 'held'} style={{ transform: `translateX(${((held ?? at) / LAST) * 100}cqi)` }} />
          {Object.entries(names).map(([i, name]) => <span key={i} className={Number(i) === at ? 'shown' : undefined} style={{ left: `${(i / LAST) * 100}%`, transform: `translateX(${back(Number(i), name)}%)` }}>{name}</span>)}
        </div>
      </div>
      <button type="button" className="pane square" aria-label={t('deposit.earlier')} aria-disabled={at === 0} onClick={() => go(at - 1)}><Icon name="back" /></button>
      <button type="button" className="pane square" aria-label={t('deposit.later')} aria-disabled={at === LAST} onClick={() => go(at + 1)}><Icon name="next" /></button>
    </div>
  )
}
