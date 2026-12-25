import { expect, it } from 'vitest'
import { inr } from './format.js'

it('shows paise with two digits, and only when there are any', () => {
  expect([0, 1400000, 1400050, 1400005, 12500000].map(inr)).toEqual(['₹0', '₹14,000', '₹14,000.50', '₹14,000.05', '₹1,25,000'])
})
