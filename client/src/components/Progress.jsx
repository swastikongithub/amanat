// Where someone is in a few steps: panes that fill, and the same in words.
export const Progress = ({ step, of, children }) => (
  <p className="prog" role="status">
    <span className="prog-panes" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < step ? 'on' : undefined} />)}</span>
    <span>{children}</span>
  </p>
)
