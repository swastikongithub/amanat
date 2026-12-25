// Where everything stands on the card of a PG on a phone. All sizes are css pixels. The numbers come from design/light/find-phone.
export const LEAST_TALL = 120
const AIR = 16 // between the name and the panes
const TWELVE = 257 // the width of twelve panes
const WATER = 12 // between the waterline and the words

// top: where the name ends. under: the height of the words at the bottom, with the space below them.
// until: how far down the sky the name stands, for readable().
export function cardScene({ width, height, top, under }) {
  const ground = Math.round(Math.min(height * 0.72, height - under - WATER))
  const tall = Math.round(Math.max(LEAST_TALL, Math.min(height * 0.44, ground - top - AIR)))
  // Twelve panes are as wide as in the picture, also on the narrowest phone. A few panes get a little wider, and never fill the card.
  const room = Math.max(width * 0.734, Math.min(width * 0.86, TWELVE))
  return { ground, tall, left: (width - room) / 2, width: room, most: 25, gap: 0.26, until: Math.min(1, Math.ceil((top / ground) * 10) / 10) }
}
