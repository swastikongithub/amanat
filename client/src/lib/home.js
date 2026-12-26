import { readable, SKIES } from './skies.js'

// The landing page is one place, and the scroll is the time: night, evening, the last light, morning. Everything here is plain numbers,
// so that the 3D picture and the flat one show the same thing, and tests can read it.

// Lengths are metres in that place. The glass of the student stands at 0, 0. The camera looks straight ahead: `ground` is where the horizon is on the screen.
export const FOCAL = 1.07 // how large something is, 1 m away, as a share of the height of the screen
export const SHEET = { wide: 1.6, tall: 1.5 } // one PG
export const LIGHT = { wide: 0.8, tall: 2.1 } // one student
// No words stand on the fourth one: it is only there so that the night does not turn grey on its way to the morning.
export const TIMES = ['Night', 'Dusk', 'Plum', 'Dawn', 'Soft morning'].map((name) => (name === 'Dawn' ? SKIES.Dawn : readable(SKIES[name], 0.8, 0)))

// The way through the seven scenes. The first number is how many screens someone has scrolled, and the last one is where the stage ends.
// x: where the student's glass stands on the screen, 0 to 1. y, z: the camera. time: which sky. fill: the light in that glass.
// row: the lights of other students beside it. all: how far every PG is lit.
const NIGHT = { x: 0.68, y: 0.85, z: 10.5, ground: 0.74, time: 0, fill: 0.04, row: 0, all: 0 }
const CLOSE = { ...NIGHT, x: 0.72, y: 0.5, z: 4.3, ground: 0.68 }
const ROW = { ...CLOSE, x: 0.9, y: 0.7, z: 8.4, ground: 0.66, time: 2, fill: 1, row: 1 }
const MORNING = { x: 0.5, y: 5.4, z: 17.5, ground: 0.62, time: 4, fill: 1, row: 0, all: 1 }
const PATH = [
  [0, NIGHT], [0.4, NIGHT],
  [1.05, { ...CLOSE, z: 6.4, time: 0.3 }], [1.65, { ...CLOSE, z: 6.2, time: 0.4 }],
  [2, { ...CLOSE, time: 0.8 }], [2.7, { ...CLOSE, time: 0.9 }],
  [3.05, { ...CLOSE, z: 4.1, time: 1, fill: 0.012 }], [3.75, { ...CLOSE, z: 4.1, time: 1, fill: 0.012 }],
  [5.6, { ...CLOSE, z: 4, time: 2, fill: 1 }], [5.75, { ...CLOSE, z: 4, time: 2, fill: 1 }],
  [6.3, ROW], [6.95, ROW],
  [7.75, MORNING], [8.1, MORNING],
]
export const END = PATH.at(-1)[0]
// Where each scene stands still, for the Tab key and for people who asked for less motion.
export const SCENES = [0, 1.35, 2.35, 3.4, 5.65, 6.6, END]

// On a phone, and on every screen that is taller than wide, the words stand above the glass, not beside it.
const onPhone = (now) => ({ ...now, ...(now.all ? { z: 17, y: 6.2, ground: 0.63 } : now.row ? { x: 0.86, z: 14.8, y: 1.2, ground: 0.72 } : now.z > 8 ? { x: 0.5, z: 11, ground: 0.57 } : { x: 0.5, z: now.z + 2.2, ground: 0.78 }) })
const PATHS = { false: PATH, true: PATH.map(([at, now]) => [at, onPhone(now)]) }

const clamp = (v) => Math.max(0, Math.min(1, v))
const soft = (t) => t * t * (3 - 2 * t)
export function stateAt(at, phone = false) {
  const path = PATHS[phone]
  let i = 0
  while (i < path.length - 2 && at > path[i + 1][0]) i++
  const [[from, a], [to, b]] = [path[i], path[i + 1]]
  const t = clamp((at - from) / (to - from))
  // The light fills as fast as someone scrolls. Everything else starts and ends slowly.
  return Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * (key === 'fill' ? t : soft(t))]))
}

// How well the words of a scene can be seen. They are gone before the next ones come, so two never stand in one place.
const SEEN = [[-1, -1, 0.35, 0.7], [0.9, 1.1, 1.6, 1.78], [1.82, 2, 2.68, 2.85], [2.9, 3.08, 3.6, 3.75], [3.78, 3.92, 5.72, 5.9], [6.1, 6.32, 6.9, 7.1], [7.4, 7.7, 99, 99]]
export const seenAt = (scene, at) => { const [come, there, go, gone] = SEEN[scene]; return clamp(Math.min(come === there ? 1 : (at - come) / (there - come), go === gone ? 1 : (gone - at) / (gone - go))) }
// Which of the four moments the light has reached.
export const momentAt = (fill) => Math.min(3, Math.floor(clamp(fill) * 4))

// Always the same place for the same number, without a random number that would be another one tomorrow.
const chance = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }

// Where the PGs stand: rows on both sides of an open way, the nearest first. Everybody can be seen from the first scene.
const ROWS = [[4.2, 3.1, 4.6], [0.4, 3.3, 4], [-4, 2.4, 3.6], [-9, 1.6, 3.5], [-15, 1.3, 3.5], [-22, 1.4, 3.8], [-30, 1.6, 4.2], [-39, 2, 4.8], [-49, 2.4, 5.6], [-60, 3, 6.4]]
export function placesOf(count) {
  const all = ROWS.flatMap(([z, way, step], row) => Array.from({ length: Math.ceil(count / 2) }, (_, k) => [-1, 1].map((side) => {
    const n = row * 97 + k * 2 + (side > 0 ? 1 : 0)
    // The words stand on the left, so the nearest glass there stands further out.
    const aside = side < 0 && z > -2 ? 4 : 0
    return { x: side * (way + aside + SHEET.wide / 2 + k * step + chance(n) * (step - SHEET.wide - 0.35)), z: z + (chance(n + 0.5) - 0.5) * 2.2 }
  })).flat())
  return all.toSorted((a, b) => Math.hypot(a.x * 1.5, 14 - a.z) - Math.hypot(b.x * 1.5, 14 - b.z)).slice(0, count)
}

// The lights of five other students, for the scene that says what a light means: [on time, late, part, nothing], beside the student's own.
export const OTHERS = [[1, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]].map((counts, i) => ({ x: -(i + 1) * (LIGHT.wide + 0.2), z: 0, counts }))
// Where the words under them stand, as the middle of each kind.
export const KINDS_AT = [-(LIGHT.wide + 0.2), ...OTHERS.slice(2).map(({ x }) => x)]

// How one PG could look one day: [on time, late, part, nothing]. Only for the last scene, where the words say that it is made up.
export function exampleOf(i) {
  const many = 3 + Math.floor(chance(i + 0.3) * 7)
  const late = Math.floor(chance(i + 0.6) * many * 0.4)
  const none = Math.floor(chance(i + 0.8) * many * 0.35)
  const part = many - late - none > 1 && chance(i + 0.9) > 0.6 ? 1 : 0
  return [many - late - part - none, late, part, none]
}

// Where something stands on the screen, in css pixels: the middle of its foot, and how large one metre is there. Behind the camera: null.
export function onScreen({ x, z }, now, { width, height }) {
  const far = now.z - z
  if (far < 0.4) return null
  const metre = (FOCAL * height) / far
  const eye = -((now.x - 0.5) * width * now.z) / (FOCAL * height)
  return { left: width / 2 + (x - eye) * metre, foot: height * now.ground + now.y * metre, metre }
}

// How sharp a picture can be without more than so many million points. A large screen gets the same work as a small one.
export const sharpness = ({ width, height }, million, most = 1.5) => Math.min(window.devicePixelRatio, most, Math.sqrt((million * 1e6) / Math.max(1, width * height)))

// Who asked to save data, or has a slow line, gets the flat picture. So does a device with little memory, which most cheap phones are,
// and one without a real graphics card: there the processor would draw it.
export async function wants3D() {
  const { saveData, effectiveType = '' } = navigator.connection ?? {}
  if (saveData || /2g|3g/.test(effectiveType) || navigator.deviceMemory < (matchMedia('(pointer: coarse)').matches ? 6 : 4) || navigator.hardwareConcurrency < 4) return false
  const asked = new Worker(new URL('./card.js', import.meta.url), { type: 'module' })
  const name = await new Promise((answer) => { asked.onmessage = (e) => answer(e.data); asked.onerror = () => answer(''); setTimeout(answer, 5000, '') })
  asked.terminate()
  return !!name && !/swiftshader|llvmpipe|software|basic render/i.test(name)
}
