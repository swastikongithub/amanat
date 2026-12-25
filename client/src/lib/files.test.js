import { expect, it } from 'vitest'
import { fileName } from './files.js'

const t = (key) => ({ 'proof.types.agreement': 'Rent agreement', 'proof.types.police_form': 'Police form', 'proof.types.rent_payment': 'Rent payment', 'proof.types.room_photo': 'Room photo' })[key]
const files = [{ id: 'a', type: 'agreement' }, { id: 'b', type: 'police_form' }, { id: 'c', type: 'agreement' }]

it('numbers only the papers that share a name, in the order in which they are shown', () => {
  expect(files.map((f) => fileName(f, files, t))).toEqual(['Rent agreement, 1', 'Police form', 'Rent agreement, 2'])
})

it('finds a paper by its id, because pages make copies of the list', () => {
  expect(fileName({ ...files[2], about: '' }, files, t)).toBe('Rent agreement, 2')
})

it('leaves out the number where the month or the room is shown already', () => {
  const more = [{ id: 'd', type: 'rent_payment', about: 'May 2026' }, { id: 'e', type: 'rent_payment', about: 'June 2026' }, { id: 'f', type: 'room_photo', area: 'wall' }, { id: 'g', type: 'room_photo', area: 'bed' }]
  expect(more.map((f) => fileName(f, more, t))).toEqual(['Rent payment', 'Rent payment', 'Room photo', 'Room photo'])
})
