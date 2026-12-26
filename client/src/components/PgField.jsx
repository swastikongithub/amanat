import { useTranslation } from 'react-i18next'

// Which PG, in a form. It looks like the other fields and opens the search, because nobody can scroll through a hundred names.
// The search itself stands beside the form, not in it: <Search onPick={...} />. pg: the chosen one, once its name is known. value: its id.
export function PgField({ id, label, value, pg, error, onOpen }) {
  const { t } = useTranslation()
  return (
    <div>
      <span id={`${id}-label`} className="fl">{label}</span>
      <button type="button" id={id} className="in opens" aria-haspopup="dialog" aria-labelledby={`${id}-label ${id}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} onClick={onOpen}>
        {pg ? `${pg.name}, ${pg.area}` : t(value ? 'common.loading' : 'start.choosePg')}
      </button>
      {error && <p id={`${id}-error`} className="bad mt-2">{error}</p>}
    </div>
  )
}
