import { useLayoutEffect, useRef, useState } from 'react'

const withCommas = (text) => (/^\d+$/.test(text) ? Number(text).toLocaleString('en-IN') : text)

// An amount in rupees. It shows commas, except while someone is typing in it.
export function Money({ value, onChange, ...input }) {
  const field = useRef(null)
  const [typing, setTyping] = useState(false)
  // Taking the commas out would lose the selection, and new digits would end up behind the old ones.
  useLayoutEffect(() => { if (typing) field.current.select() }, [typing])
  return (
    <input
      ref={field} inputMode="numeric" autoComplete="off" {...input} value={typing ? value : withCommas(value)}
      onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => onChange({ target: { value: e.target.value.replace(/[^\d.]/g, '') } })}
    />
  )
}
