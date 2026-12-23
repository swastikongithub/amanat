const PATHS = {
  back: ['M11 4L6 9l5 5'],
  next: ['M7 3.500l5.500 5.500L7 14.500'],
  down: ['M4 7l5 5 5-5'],
  shield: ['M9 1.800l5.800 2.200v4.400c0 3.700-2.500 6.300-5.800 7.800-3.300-1.500-5.800-4.100-5.800-7.800V4z', 'M6.400 8.900l1.900 1.900 3.400-3.700'],
}

export const Icon = ({ name, className = '' }) => (
  <svg className={`ic ${className}`} viewBox="0 0 18 18" aria-hidden="true">{PATHS[name].map((d) => <path key={d} d={d} />)}</svg>
)
