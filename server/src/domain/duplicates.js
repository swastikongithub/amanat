export const plain = (text) => (text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()

// "Test P.G. 1 Boys Hostel" and "Test PG 1" are likely the same place.
const COMMON = new Set(['pg', 'p', 'g', 'the', 'boys', 'girls', 'boy', 'girl', 'hostel', 'house', 'homes', 'rooms', 'accommodation', 'paying', 'guest'])
const core = (name) => plain(name).split(' ').filter((w) => !COMMON.has(w)).join(' ') || plain(name)

// The same PG twice: name, area and address all match. A blank address proves nothing.
export const matchKey = ({ name, area, address }) => (plain(address) ? [plain(name), area, plain(address)].join('|') : undefined)

export function compareWithList(pg, list) {
  const key = matchKey(pg)
  const names = (p) => [p.name, ...(p.earlierNames ?? [])].map(core)
  const same = key && list.find((other) => matchKey(other) === key)
  const similar = list.filter((other) => other !== same && (
    (pg.phone && pg.phone === other.phone)
    || (pg.area === other.area && names(pg).some((n) => names(other).includes(n)))
  ))
  return { same: same || undefined, similar }
}
