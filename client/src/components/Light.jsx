const FULL = { part: 0.5, none: 0 }

// The small light: for a date, a score, a step of a few, or one kind of record. It fills from below, and glides when `fill` changes.
// kind: onTime is warm, late is cool, part and none stand in dark glass. fill: 0 to 1. The words beside it say the same, so it is never read out.
export const Light = ({ size = 'date', kind = 'onTime', fill = FULL[kind] ?? 1, className = '' }) => (
  <i aria-hidden="true" className={`light light-${size} light-${kind} ${className}`} style={{ '--part': Math.min(1, Math.max(0, fill || 0)) }} />
)
