const PATHS = {
  back: ['M11 4L6 9l5 5'],
  next: ['M7 3.500l5.500 5.500L7 14.500'],
  down: ['M4 7l5 5 5-5'],
  shield: ['M9 1.800l5.800 2.200v4.400c0 3.700-2.500 6.300-5.800 7.800-3.300-1.500-5.800-4.100-5.800-7.800V4z', 'M6.400 8.900l1.900 1.900 3.400-3.700'],
}

export const Icon = ({ name, className = '' }) => (
  <svg className={`ic ${className}`} viewBox="0 0 18 18" aria-hidden="true">{PATHS[name].map((d) => <path key={d} d={d} />)}</svg>
)

const STAR = 'M9 1.300l2.370 4.900 5.330.720-3.880 3.740.960 5.340L9 13.440 4.220 16l.960-5.340L1.300 6.920l5.330-.720z'
export const Star = ({ className = 'st', fill }) => <svg className={className} viewBox="0 0 18 18" aria-hidden="true" fill={fill}><path d={STAR} /></svg>
