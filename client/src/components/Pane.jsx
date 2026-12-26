import { Link } from 'react-router'
import { Button } from './Button.jsx'
import { Icon } from './Icon.jsx'

// The last word and the arrow stay together, so that no arrow stands alone on the next line.
function glue(words, arrow) {
  const cut = typeof words === 'string' ? words.trimEnd().lastIndexOf(' ') + 1 : -1
  return cut < 0 ? <>{words}{arrow}</> : <>{words.slice(0, cut)}<span className="glued">{words.slice(cut)}{arrow}</span></>
}

// Everything small that can be pressed: a pane of glass, and more glass opens in it under the mouse or a finger. `to` opens a page of the site, `href` another address,
// and without them it is a button, with `busy` and `notYet` as in Button.jsx.
// arrow: 'next' or 'down' if it opens something, 'back' stands in front of the words. quiet: only words with an arrow, for a sentence.
// aria-pressed: true is dark glass, and with `tick` it also has a small tick. current: one of a few places, true where you are. Give aria-current too.
export function Pane({ to, href, arrow, quiet, current, tick, className = '', children, ...rest }) {
  const back = arrow === 'back'
  const sign = arrow ?? (quiet ? 'next' : undefined)
  const place = current === undefined ? '' : current ? 'place here' : 'place'
  const icon = sign && <Icon name={sign} className={back ? 'arrow before' : sign === 'down' ? 'arrow under' : 'arrow'} />
  const words = tick ? <><Icon name="check" className="mark" /><span>{children}</span></> : children
  const all = {
    ...rest,
    className: [quiet ? 'quiet' : 'pane', place, tick && 'has-mark', className].filter(Boolean).join(' '),
    children: back ? <>{icon}{words}</> : quiet ? glue(words, icon) : <>{words}{icon}</>,
  }
  if (to !== undefined) return <Link to={to} {...all} />
  if (href !== undefined) return <a href={href} {...all} />
  return <Button type="button" {...all} />
}
