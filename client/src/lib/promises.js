export const PROMISES = ['meals', 'wifi', 'laundry', 'power_backup', 'cleaning']
export const NO_AGREEMENT = 'none'

// "I have no agreement" is one more choice beside the promises. It clears them, and they clear it.
// The server keeps the two apart, as `promised` and `noAgreement`.
export const chosenOf = ({ promised, noAgreement }) => [...promised, ...(noAgreement ? [NO_AGREEMENT] : [])]
export function choose(before, now) {
  const added = now.find((one) => !before.includes(one))
  if (added === NO_AGREEMENT) return { promised: [], noAgreement: true }
  return { promised: now.filter((one) => one !== NO_AGREEMENT), noAgreement: !added && now.includes(NO_AGREEMENT) }
}
