// The first screen of one PG: where its panes stand, and which student each pane is. All sizes are css pixels.
// The numbers come from design/light: pg-computer, pg-phone and pg-phone-small.
const INNER = 1440
const PANE = 46 // the widest pane, where the panes are 392 tall
const GAP = 0.24
const TALL = 392
const LEAST_TALL = 112

// The room below the text and above the facts: air over the panes, the panes, and the words in the water.
// under: whether anything stands in the water right below the panes. gap: the least that text and facts stay apart.
// larger: how much larger someone has set the text in the browser. The room for words grows with it.
export function roomOf({ low, wide, under, larger = 1 }) {
  if (wide) { const words = (low ? 96 : 122) * larger; return { air: 24, words, gap: 24 + words } }
  const air = low ? 12 : 20
  const words = (under ? 100 : 32) * larger
  return { air, words, gap: air + LEAST_TALL + words }
}

// wide: the text stands beside the panes, otherwise above them. top: where the text ends. under: the height of the facts.
// letter: the size of the answer. Its first line decides where the panes begin.
export function sceneOf({ width, height, top, under, side, wide, letter, count, air, words, larger = 1 }) {
  const inner = Math.min(width, INNER)
  const edge = (width - inner) / 2
  const ground = Math.round(height - under - words)
  if (!wide) {
    const room = width - 2 * side
    // A few panes start at the left edge, under the text. Many share the whole width, and so does the clear sheet.
    const own = count ? Math.min(room, Math.round(PANE * (count + GAP * (count - 1)))) : room
    return { ground, left: side, width: own, tall: Math.max(LEAST_TALL, Math.round(ground - top - air)), most: PANE, broad: Infinity, to: width - side }
  }
  // Above the panes stands the line of the one that is touched, and above that the header.
  const tall = Math.round(Math.min(ground * 0.669, ground - 146 * larger))
  const left = Math.round(edge + side + letter * 5.97 + 56)
  // At the right stand the names of the sections. On a smaller window they come closer.
  const right = Math.round(edge + inner - Math.min(260, 168 + Math.max(0, inner - 1041) * 0.2306))
  // The line above a pane ends before "Share" and "Compare".
  const to = Math.min(right, Math.round(edge + inner - side - 160))
  return { ground, left, width: right - left, tall, most: PANE * Math.max(1, tall / TALL), broad: 1.13, to }
}

// On a phone the panes stand between the words on the sky and the white sheet. The numbers come from pg-phone and pg-phone-small.
const PHONE_GAP = 0.325
const WATER = 36 // from the waterline down to the sheet
const SHORTEST = 120
const TALLEST = 340
const LEAST_AIR = 28
const ROOMY = 246 // px between the words and the first part of the sheet: here every gap has its full size
const TIGHT = 186 // here every gap is as small as in pg-phone-small

// height: from the top of the window to the bar at the bottom. top: where the words on the sky end.
// first: the height of the part of the white sheet that has to be in view. sheet: where the sheet begins.
export function phoneSceneOf({ width, height, top, first, side, count }) {
  const free = height - top - first - WATER
  const roomy = Math.min(1, Math.max(0, (free - TIGHT) / (ROOMY - TIGHT)))
  const under = 10 + 12 * roomy
  const tall = Math.round(Math.min(TALLEST, Math.max(SHORTEST, free - under - 40 - 4 * roomy)))
  const air = Math.round(tall === SHORTEST ? Math.max(LEAST_AIR, Math.min(40, free - under - SHORTEST)) : 40 + 4 * roomy)
  const ground = Math.round(top + air + tall)
  const room = width - 2 * side
  // A few panes start at the left edge, under the words. Many share the whole width, and so does the clear sheet.
  const own = count ? Math.min(room, Math.round(PANE * (count + PHONE_GAP * (count - 1)))) : room
  return { ground, sheet: ground + WATER, left: side, width: own, tall, most: PANE, broad: Infinity, gap: PHONE_GAP }
}

// Words under the panes stand in the middle of their group, as long as there is room. Otherwise they make room for each other.
export function spread(middles, widths, from, to, gap = 12) {
  const left = middles.map((middle, i) => middle - widths[i] / 2)
  left.forEach((x, i) => { left[i] = Math.max(x, i ? left[i - 1] + widths[i - 1] + gap : from) })
  for (let i = left.length - 1; i >= 0; i--) left[i] = Math.min(left[i], (i < left.length - 1 ? left[i + 1] - gap : to) - widths[i])
  return left
}

// The single cases in the order of their panes, see panesOf() in light.js. null below 5 cases: they are not public yet.
export function casesOf(record) {
  if (!record?.lines) return null
  const { lines, onTime, late, part } = record
  const full = onTime + late
  const share = (line) => line.back / line.paid
  const kinds = [...Array(onTime).fill('onTime'), ...Array(late).fill('late'), ...Array(part).fill('part'), ...Array(lines.length - full - part).fill('none')]
  const inOrder = [...lines.slice(0, full), ...lines.slice(full, full + part).toSorted((a, b) => share(b) - share(a)), ...lines.slice(full + part)]
  return inOrder.map((line, i) => ({ ...line, kind: kinds[i] }))
}
