import { Link } from 'react-router'
import { Icon } from './Icon.jsx'

// One line of a list that opens something. The whole row is one target. `end` is a short word at its right side.
export function Row({ to, title, text, end, onClick }) {
  return (
    <li className="go">
      <Link to={to} onClick={onClick}>
        <span><b>{title}</b>{text && <span className="s">{text}</span>}</span>
        <span className="flex shrink-0 items-center gap-2 text-soft">{end}<Icon name="next" /></span>
      </Link>
    </li>
  )
}
