import { useEffect, useId, useRef } from 'react'
import { Icon } from './Icon.jsx'
import { Pane } from './Pane.jsx'

// A label, its input, an optional hint, and an error that says how to fix it.
export function Field({ label, hint, error, as: Tag = 'input', options, id, className = '', ...input }) {
  const own = useId()
  const inputId = id ?? own
  const about = [hint && `${inputId}-hint`, error && `${inputId}-error`].filter(Boolean).join(' ')
  return (
    <div className={className}>
      <label id={`${inputId}-label`} className="fl" htmlFor={inputId}>{label}</label>
      <Tag id={inputId} className="in" aria-invalid={error ? true : undefined} aria-describedby={about || undefined} {...input}>
        {options?.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Tag>
      {hint && <p id={`${inputId}-hint`} className="s mt-2">{hint}</p>}
      {error && <p id={`${inputId}-error`} className="bad mt-2">{error}</p>}
    </div>
  )
}

// One of a few, or with `several` some of a few. Under the words lie real radio buttons or tick boxes, unseen.
// options: [value, words, language of the words when it is not the language of the page].
// quiet: the label is only for screen readers, where a heading above already says it. equal: all panes are equally wide, for two equal answers.
export function Choices({ label, quiet, options, value, onChange, several, equal, hint, error, disabled, className }) {
  const id = useId()
  const pick = (one) => onChange(!several ? one : value.includes(one) ? value.filter((v) => v !== one) : [...value, one])
  return (
    <fieldset className={className} disabled={disabled} aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}>
      <legend className={quiet ? 'sr-only' : 'fl'}>{label}</legend>
      <div className={equal ? 'choices equal' : 'choices'}>
        {options.map(([one, text, lang]) => (
          <label key={one} className={several ? 'chip has-mark' : 'chip'}>
            <input type={several ? 'checkbox' : 'radio'} name={id} checked={several ? value.includes(one) : value === one} onChange={() => pick(one)} />
            {several && <Icon name="check" className="mark" />}
            <span lang={lang} data-text={text}>{text}</span>
          </label>
        ))}
      </div>
      {hint && <p id={`${id}-hint`} className="s mt-2">{hint}</p>}
      {error && <p id={`${id}-error`} className="bad mt-2">{error}</p>}
    </fieldset>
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
      <ul>{list.map(([id, text]) => <li key={id} className="mt-2"><Pane quiet href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.focus() }}>{text}</Pane></li>)}</ul>
    </div>
  )
}
