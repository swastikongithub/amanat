import { useEffect, useId, useRef } from 'react'

// A label, its input, an optional hint, and an error that says how to fix it.
export function Field({ label, hint, error, as: Tag = 'input', options, id, className = '', ...input }) {
  const own = useId()
  const inputId = id ?? own
  const about = [hint && `${inputId}-hint`, error && `${inputId}-error`].filter(Boolean).join(' ')
  return (
    <div className={className}>
      <label className="fl" htmlFor={inputId}>{label}</label>
      <Tag id={inputId} className="in" aria-invalid={error ? true : undefined} aria-describedby={about || undefined} {...input}>
        {options?.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Tag>
      {hint && <p id={`${inputId}-hint`} className="s mt-1">{hint}</p>}
      {error && <p id={`${inputId}-error`} className="bad mt-1">{error}</p>}
    </div>
  )
}

// Lists what is missing at the top, with a link to each part. `attempt` moves the focus here again after every try.
export function ErrorSummary({ title, errors, attempt }) {
  const box = useRef(null)
  const list = Object.entries(errors)
  useEffect(() => { if (attempt) box.current?.focus() }, [attempt])
  if (!list.length) return null
  return (
    <div ref={box} role="alert" tabIndex={-1} className="err">
      <p className="font-semibold">{title}</p>
      <ul>{list.map(([id, text]) => <li key={id}><a className="lnk" href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.focus() }}>{text}</a></li>)}</ul>
    </div>
  )
}
