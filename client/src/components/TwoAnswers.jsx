import { useId } from 'react'

// A question with two answers, both in real words: "On the 5th" and "Never". Never On and Off. The same shape as Choices, in Field.jsx.
// options: [value, words, language of the words when it is not the language of the page], twice. value: null while nothing is chosen.
// quiet: the question is only for screen readers, where the page already says it.
export function TwoAnswers({ label, quiet, options, value, onChange, hint, error, disabled, className = '' }) {
  const id = useId()
  return (
    <div
      role="radiogroup" className={`either ${quiet ? 'alone' : ''} ${className}`} aria-labelledby={`${id}-label`} aria-disabled={disabled || undefined} aria-invalid={error ? true : undefined}
      aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
    >
      <div className={quiet && !hint ? 'sr-only' : 'min-w-0'}>
        <p id={`${id}-label`} className={quiet ? 'sr-only' : undefined}>{label}</p>
        {hint && <p id={`${id}-hint`} className="s">{hint}</p>}
      </div>
      <div className="pair">
        {options.map(([one, text, lang]) => (
          <label key={String(one)} className="half">
            <input type="radio" name={id} checked={value === one} disabled={disabled} onChange={() => onChange(one)} />
            <span lang={lang} data-text={text}>{text}</span>
          </label>
        ))}
      </div>
      {error && <p id={`${id}-error`} className="bad">{error}</p>}
    </div>
  )
}
