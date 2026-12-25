import { Light } from './Light.jsx'

// Where someone is in a few steps: small lights that fill, and the same in words.
export const Progress = ({ step, of, children }) => (
  <p className="prog" role="status">
    <span className="prog-panes">{Array.from({ length: of }, (_, i) => <Light key={i} size="step" fill={i < step ? 1 : 0} />)}</span>
    <span>{children}</span>
  </p>
)
