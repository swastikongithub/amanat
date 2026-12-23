// Every background is three colours: main, edge, glow. Add a line here to add a gradient to the whole site.
export const SKIES = {
  'First light': ['#F0FBFF', '#C7E0FF', '#FFFFFF'],
  Sky: ['#D3EEFF', '#9CCBFF', '#F4FEFF'],
  Lilac: ['#DCE8FF', '#B4D0FF', '#FCEAF3'],
  'Deep sky': ['#C4E1FF', '#84B8FF', '#EAF6FF'],
  Dusk: ['#FFDCC8', '#C9D6FF', '#FFF3EA'],
  Ember: ['#FFC4A6', '#FF8C63', '#FFDCCB'],
  Clear: ['#F4F8FF', '#E2ECFF', '#FFFFFF'],
  Night: ['#3353D2', '#2746C7', '#3E5FDC'],
}

const INK = '#10161D'
const PAPER = '#FDFDFF'

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const hex = (parts) => `#${parts.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`
export const blend = (a, b, t) => { const to = rgb(b); return hex(rgb(a).map((v, i) => v + (to[i] - v) * t)) }
// Past the edge colour, away from the glow: the darkest part of the gradient.
const beyond = ([, edge, glow], k) => blend(edge, glow, -k)

const light = (colour) => {
  const [r, g, b] = rgb(colour).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => {
  const [x, y] = [light(a), light(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// Every shade that text can end up on, not only the three that were picked.
export const shades = (c) => [...c, beyond(c, 0.3), beyond(c, 0.6), beyond(c, 0.9), blend(c[0], c[1], 0.5), blend(c[0], c[2], 0.5), blend(c[1], c[2], 0.5)]
const worst = (c, text) => Math.min(...shades(c).map((shade) => contrast(shade, text)))

// Picks dark or light text, and softens the colours until that text can be read.
export function readable(picked) {
  const [on, off] = worst(picked, INK) >= worst(picked, PAPER) ? [INK, PAPER] : [PAPER, INK]
  for (let step = 0; step <= 20; step++) {
    const colours = picked.map((c) => blend(c, off, step / 20))
    if (worst(colours, on) >= 4.5) return { colours, on, off, softened: step > 0 }
  }
}

export function skyVars(picked) {
  const { colours, on, off } = readable(picked)
  return { '--s0': beyond(colours, 0.3), '--s1': colours[0], '--s2': colours[1], '--s3': colours[2], '--on': on, '--off': off }
}
