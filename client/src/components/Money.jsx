import { useLayoutEffect, useRef, useState } from 'react'

const withCommas = (text) => (/^\d+$/.test(text) ? Number(text).toLocaleString('en-IN') : text)

// An amount in rupees. It shows commas, except while someone is typing in it.
// size: 'question' when it is the one thing that a step asks for, 'huge' when it leads a sheet. Both stand in a field like every other input.
export function Money({ value, onChange, size = '', className = 'in', ...input }) {
  const field = useRef(null)
  const [typing, setTyping] = useState(false)
  // Taking the commas out would lose the selection, and new digits would end up behind the old ones.
  useLayoutEffect(() => { if (typing) field.current.select() }, [typing])
  return (
    <span className={`pre rupee ${size}`}>
      <span aria-hidden="true">₹</span>
      <input
        ref={field} className={className} inputMode="decimal" autoComplete="off" {...input} value={typing ? value : withCommas(value)}
        onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => onChange({ target: { value: e.target.value.replace(/[^\d.]/g, '') } })}
      />
    </span>
  )
}
