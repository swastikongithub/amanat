import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { answerOf } from '../lib/facts.js'
import { narrow } from '../lib/find.js'
import { useAllPgs } from '../lib/pgList.js'
import { togglePick } from '../lib/picks.js'
import { Button } from './Button.jsx'
import { PickPane } from './CompareTray.jsx'
import { Field } from './Field.jsx'
import { Shapes } from './Loading.jsx'
import { Pane } from './Pane.jsx'
import { Problem } from './Problem.jsx'
import { Sheet } from './Sheet.jsx'

const MANY = 8 // from here on it is quicker to type a name than to look through the list

// Which PGs stand beside each other. A PG that is no longer on the list can still be taken out here.
export function PickSheet({ picks, open, onClose }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const all = useAllPgs('', open)
  const pgs = all.data?.pgs ?? []
  const gone = all.data?.total === pgs.length ? picks.filter((pick) => !pgs.some((pg) => pg.id === pick.id)) : []
  const shown = q.trim() ? narrow(all.data, { q }).pgs : pgs
  const row = (pg, words, pane) => <li key={pg.id} className="pick-row"><p><b>{pg.name}</b>{words.map((text) => <span key={text}>{text}</span>)}</p>{pane}</li>
  return (
    <Sheet title={t('compare.which')} open={open} onClose={onClose}>
      {pgs.length > MANY && (
        <Field
          className="mt-5" label={t('find.name')} type="search" enterKeyHint="search" autoComplete="off" maxLength={100}
          placeholder={t('find.anyName')} value={q} onChange={(e) => setQ(e.target.value)}
        />
      )}
      {all.isPending ? <Shapes className="mt-5"><b className="sk h-12!" /><b className="sk h-12!" /><b className="sk h-12!" /></Shapes>
        : all.isError && !all.data ? <div className="mt-5"><Problem small title={t('find.failed')} error={all.error} retry={() => all.refetch()} /></div> : (
          <ul className="mt-3">
            {gone.map((pg) => row(pg, [t('compare.gone')], (
              <Pane aria-label={t('compare.removeLabel', { name: pg.name })} onClick={() => togglePick(pg)}>{t('compare.remove')}</Pane>
            )))}
            {shown.map((pg) => row(pg, [answerOf(t, pg), `${t(`type.${pg.type}`)}, ${pg.area}`], <PickPane pg={pg} picked={picks.some((p) => p.id === pg.id)} />))}
          </ul>
        )}
      <p role="status" className={q.trim() && !shown.length ? 's mt-5' : 'sr-only'}>{q.trim() && !shown.length && t('compare.noneFound', { name: q.trim() })}</p>
      <div className="sheet-end">
        <Button notYet={picks.length < 2 && t('tray.more')} onClick={onClose}>{t('tray.compare', { count: picks.length })}</Button>
      </div>
    </Sheet>
  )
}
