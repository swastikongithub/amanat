import { Link } from 'react-router'
import { Icon } from './Icon.jsx'

// One line of a list that opens something: a page with `to`, or a sheet with `onClick` alone. The whole row is one target.
// `end` is a short word at its right side. Everything else goes to the link or button.
export function Row({ to, title, text, end, ...rest }) {
  const inside = (
    <>
      <span><b>{title}</b>{text && <span className="s">{text}</span>}</span>
      <span className="go-end">{end}<Icon name="next" /></span>
    </>
  )
  return <li className="go">{to ? <Link to={to} {...rest}>{inside}</Link> : <button type="button" {...rest}>{inside}</button>}</li>
}
