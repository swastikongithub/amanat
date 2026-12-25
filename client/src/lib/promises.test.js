import { expect, it } from 'vitest'
import { choose, chosenOf } from './promises.js'

it('lets several promises stand together', () => {
  expect(choose([], ['meals'])).toEqual({ promised: ['meals'], noAgreement: false })
  expect(choose(['meals'], ['meals', 'wifi'])).toEqual({ promised: ['meals', 'wifi'], noAgreement: false })
  expect(choose(['meals', 'wifi'], ['wifi'])).toEqual({ promised: ['wifi'], noAgreement: false })
})

it('clears the promises when there is no agreement, and the other way round', () => {
  expect(choose(['meals', 'wifi'], ['meals', 'wifi', 'none'])).toEqual({ promised: [], noAgreement: true })
  expect(choose(['none'], ['none', 'meals'])).toEqual({ promised: ['meals'], noAgreement: false })
  expect(choose(['none'], [])).toEqual({ promised: [], noAgreement: false })
})

it('shows an older record that has both, and loses nothing until someone presses', () => {
  const both = chosenOf({ promised: ['meals', 'wifi'], noAgreement: true })
  expect(both).toEqual(['meals', 'wifi', 'none'])
  expect(choose(both, ['wifi', 'none'])).toEqual({ promised: ['wifi'], noAgreement: true })
})
