// The first screen of My deposit: where its panes stand between the words and the water. All sizes are css pixels.
// The numbers come from design/light: deposit-computer, deposit-phone and deposit-phone-small.
const PANE = 46
// The first months have wide panes. The very first one is as large as the pane of the sign-in.
const WIDE = [PANE, 148, 104, 74, 56]
const paneOf = (count) => WIDE[count] ?? PANE
const GAP = 0.33
const own = (count, room) => (count ? Math.min(room, Math.round(paneOf(count) * (count + GAP * (count - 1)))) : room)

// height: what can be seen of the page. top: where the words on the sky end. water: what stands below the waterline needs this much.
// wide: the words stand beside the panes, otherwise above them. count: 0 is the clear sheet.
// Below the words, the panes always fill the page from edge to edge, however few months there are.
// Gives the height of the whole sky too. On a phone the white sheet lies over its end, from `sheet` on.
export function depositSceneOf({ width, height, top, side, water, count, phone, wide }) {
  const room = width - 2 * side
  if (phone) {
    // The button stands in the water, and the first line of the white sheet stays in view.
    const free = height - top - 68 - water
    const tall = Math.min(340, Math.max(120, free - 36))
    const ground = Math.round(top + Math.max(28, Math.min(36, free - tall)) + tall)
    return { ground, sheet: ground + water, height: ground + water + 28, tall, left: side, width: room, most: Infinity, gap: GAP, broad: Infinity }
  }
  if (!wide) {
    const ground = Math.round(Math.max(height - water, top + 28 + 180))
    return { ground, height: ground + water, tall: Math.min(400, ground - top - 28), left: side, width: room, most: Infinity, gap: GAP, broad: Infinity }
  }
  const inner = Math.min(width, 1440)
  const edge = (width - inner) / 2
  const ground = Math.round(Math.max(height - water, top + 24))
  const left = Math.round(edge + inner * 0.625)
  // A few panes stand at the right edge, over the button. The clear sheet is as wide as all twelve.
  const most = Math.round(edge + inner - side - 14 - left)
  const mine = own(count, most)
  return { ground, height: ground + water, tall: Math.round(ground * 0.522), left: left + most - mine, width: mine, most: paneOf(count), gap: GAP, broad: 1.4 }
}
