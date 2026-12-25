// One set: lines of 1.7 px on a grid of 20, round ends. At most 15 in the whole site, and always beside a word.
// Only back, close, share, search and settings may stand alone, and then the control has a name for screen readers.
const PATHS = {
  back: 'M12.2 4.5L6.7 10l5.5 5.5',
  next: 'M7.8 4.5l5.5 5.5-5.5 5.5',
  down: 'M4.5 7.5L10 13l5.5-5.5',
  close: 'M5 5l10 10M15 5L5 15',
  check: 'M4.5 10.5l3.6 3.6 7.4-8',
  search: 'M14.4 9a5.4 5.4 0 1 1-10.8 0a5.4 5.4 0 0 1 10.8 0M13.2 13.2L17 17',
  home: 'M3.3 9.2L10 3.7l6.7 5.5v7.1h-4.6v-4.6H7.9v4.6H3.3z',
  lights: 'M5 16.5V7M10 16.5v-13M15 16.5V9.5',
  help: 'M17 10a7 7 0 1 1-14 0a7 7 0 0 1 14 0M8 8a2.1 2.1 0 1 1 3.35 1.7c-.75.5-1.35.9-1.35 1.85M10 13.85v.05',
  share: 'M10 12.5v-9M6.5 6.5L10 3l3.5 3.5M4 11v5h12v-5',
  filters: 'M3 6h7M14 6h3M3 14h3M10 14h7M14 6a2 2 0 1 1-4 0a2 2 0 0 1 4 0M10 14a2 2 0 1 1-4 0a2 2 0 0 1 4 0',
  settings: 'M13.1 7.1a3.1 3.1 0 1 1-6.2 0a3.1 3.1 0 0 1 6.2 0M4 16.7c.7-3.2 3-4.7 6-4.7s5.3 1.5 6 4.7',
}

export const Icon = ({ name, className = '' }) => <svg className={`ic ${className}`} viewBox="0 0 20 20" aria-hidden="true"><path d={PATHS[name]} /></svg>

const STAR = 'M9 1.3l2.37 4.9 5.33.720-3.88 3.74.960 5.34L9 13.44 4.22 16l.960-5.34L1.3 6.92l5.33-.720z'
export const Star = ({ className = 'st', fill }) => <svg className={className} viewBox="0 0 18 18" aria-hidden="true" fill={fill}><path d={STAR} /></svg>
