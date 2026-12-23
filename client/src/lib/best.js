// The place of the one best value in a row, or -1 when nothing stands out:
// fewer than two values are known, or two share the first place.
export function best(values, { lowest = true } = {}) {
  const known = values.filter((v) => v != null)
  if (known.length < 2) return -1
  const top = lowest ? Math.min(...known) : Math.max(...known)
  return known.filter((v) => v === top).length === 1 ? values.indexOf(top) : -1
}
