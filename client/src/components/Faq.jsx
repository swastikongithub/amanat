import { Icon } from './Icon.jsx'

export const Faq = ({ items }) => (
  <div className="mt-4 border-b border-line">
    {items.map(({ q, a }) => <details key={q} className="faq"><summary><span>{q}</span><Icon name="down" /></summary><p>{a}</p></details>)}
  </div>
)
