import { useState } from 'react'

const withCommas = (text) => (/^\d+$/.test(text) ? Number(text).toLocaleString('en-IN') : text)

// An amount in rupees. It shows commas, except while someone is typing in it.
export function Money({ value, onChange, ...input }) {
  const [typing, setTyping] = useState(false)
  return (
    <input
      inputMode="numeric" autoComplete="off" {...input} value={typing ? value : withCommas(value)}
      onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => onChange({ target: { value: e.target.value.replace(/[^\d.]/g, '') } })}
    />
  )
}
