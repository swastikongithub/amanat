import { Lights } from './Lights.jsx'

// Nothing here yet, or nothing found: clear glass, one useful sentence, and the next step as buttons inside.
// small: only the words, inside a sheet or a list and on staff pages. as="h1" where the page has no other title.
export function State({ title, as: Title = 'h2', text, small, sky = 'Plum', role, children }) {
  return (
    <div role={role} className="state">
      {!small && <Lights sky={sky} panes={null} />}
      {title && <Title className="text-question">{title}</Title>}
      <p>{text}</p>
      <div>{children}</div>
    </div>
  )
}
