// One set: lines of 1.7 px on a grid of 20, round ends. At most 15 in the whole site, and always beside a word, except back, close and share.
const PATHS = {
  back: 'M12.2 4.5L6.7 10l5.5 5.5',
  next: 'M7.8 4.5l5.5 5.5-5.5 5.5',
  down: 'M4.5 7.5L10 13l5.5-5.5',
  close: 'M5 5l10 10M15 5L5 15',
  check: 'M4.5 10.5l3.6 3.6 7.4-8',
  share: 'M10 12.5V3.5M6.5 6.5L10 3l3.5 3.5M4 11v5h12v-5',
  search: 'M14.4 9a5.4 5.4 0 1 1-10.8 0a5.4 5.4 0 0 1 10.8 0M13.2 13.2L17 17',
}

export const Icon = ({ name, className = '' }) => <svg className={`ic ${className}`} viewBox="0 0 20 20" aria-hidden="true"><path d={PATHS[name]} /></svg>

const STAR = 'M9 1.3l2.37 4.9 5.33.720-3.88 3.74.960 5.34L9 13.44 4.22 16l.960-5.34L1.3 6.92l5.33-.720z'
export const Star = ({ className = 'st', fill }) => <svg className={className} viewBox="0 0 18 18" aria-hidden="true" fill={fill}><path d={STAR} /></svg>
