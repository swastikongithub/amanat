import { useQueries } from '@tanstack/react-query'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Glass, placeOf, useSize } from '../components/Lights.jsx'
import { Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { PickSheet } from '../components/PickSheet.jsx'
import { Problem } from '../components/Problem.jsx'
import { Sky, useScale } from '../components/Sky.jsx'
import { api } from '../lib/api.js'
import { compareRows, compareScene, knowNothing } from '../lib/compare.js'
import { answerOf } from '../lib/facts.js'
import { nearGlow, panesOf } from '../lib/light.js'
import { usePhone } from '../lib/phone.js'
import { mostPicks, togglePick, usePicks } from '../lib/picks.js'
import { SKIES, readable, shownSky } from '../lib/skies.js'
import { useTopSky } from '../lib/top.js'

// The lights of the PGs on one waterline, with their names in the water. `columns` may be fewer than there is room for: then a pane asks for one more.
function CompareSky({ title, columns, most, phone, onChange, children }) {
  const { t } = useTranslation()
  const [box, above, below] = [useRef(null), useRef(null), useRef(null)]
  const [size, top, under] = [useSize(box), useSize(above), useSize(below)]
  const scale = useScale()
  const panes = columns.map((pg) => panesOf(pg.data?.record))
  const known = JSON.stringify(panes)
  const scene = useMemo(() => {
    if (!size?.width || !top || !under) return null
    const side = parseFloat(getComputedStyle(above.current).paddingLeft)
    // Without a PG there is one clear sheet, at the left edge like the words.
    const what = panes.length ? { counts: panes.map((p) => p?.length ?? 0) } : { counts: [0], start: 0 }
    return compareScene({ ...size, ...what, top: top.height, under: under.height, side, phone, columns: most })
  }, [size, top, under, known, phone, most])
  const until = scene ? Math.min(0.6, Math.ceil((top.height / scene.ground) * 20) / 20) : 0.3
  const near = scene ? Number(nearGlow(Math.max(0, scene.ground - scene.places[0].tall - top.height), scene.places[0].tall).toFixed(1)) : 0
  const sky = readable(SKIES.Dusk, until, near)
  useTopSky(sky)
  // The same panes stay the same list, so that nothing is drawn again.
  const glass = useMemo(() => scene?.places.map((room, i) => {
    const own = panes[i] ?? null
    return { panes: own, place: placeOf(own, { ...room, height: size.height }, scale) }
  }), [scene, scale])
  return (
    <section ref={box} className="compare-sky on-sky" style={{ '--on': sky.on }}>
      {scene && <Sky sky={sky} {...size} ground={scene.ground} />}
      <div ref={above} className="compare-top"><h1>{title}</h1></div>
      {glass?.map((one, i) => {
        const lit = one.panes && { rise: `compare-${columns[i].id}`, label: t('record.bar', columns[i].data.record) }
        return <Glass key={columns[i]?.id ?? 'none'} {...one} {...lit} sky={sky} soon />
      })}
      <div ref={below} className="compare-names in-water">
        {children || (
          <div className="compare-grid">
            {columns.map((pg) => (
              <div key={pg.id}>
                {pg.gone ? <h2>{pg.name}</h2> : <h2><Pane quiet arrow="next" to={`/pgs/${pg.id}`} state={{ sky: shownSky(null, pg.id) }}>{pg.data?.name ?? pg.name}</Pane></h2>}
                <p>{pg.gone ? t('compare.gone') : pg.data ? answerOf(t, pg.data) : '\u00a0'}</p>
                {pg.gone && <Pane className="mt-3" aria-label={t('compare.removeLabel', { name: pg.name })} onClick={() => togglePick(pg)}>{t('compare.remove')}</Pane>}
              </div>
            ))}
            {columns.length < most && <div><Pane aria-haspopup="dialog" onClick={onChange}>{t('compare.add')}</Pane></div>}
          </div>
        )}
      </div>
    </section>
  )
}

// One question in each row. Every element says what it is, because a browser may forget that a table with other columns is a table.
function CompareRows({ rows, columns }) {
  const { t } = useTranslation()
  return (
    <div role="table" aria-label={t('compare.table')} className="compare-rows">
      <div role="row" className="sr-only"><span role="columnheader">{t('compare.question')}</span>{columns.map((pg) => <span role="columnheader" key={pg.id}>{pg.data?.name ?? pg.name}</span>)}</div>
      {rows.map(({ key, name, cells }) => (
        <div role="row" key={key} className="compare-grid">
          <span role="rowheader">{name}</span>
          {cells.map(({ text, note, best }, i) => <span role="cell" key={columns[i].id}>{best ? <b>{text}</b> : text}{note && <span> {note}</span>}</span>)}
        </div>
      ))}
    </div>
  )
}

// Two or three PGs beside each other: their lights on one waterline, and below it first what is different. See design/light/compare-computer.
export default function Compare() {
  const { t } = useTranslation()
  const phone = usePhone()
  const most = mostPicks()
  const picks = usePicks()
  const [choosing, setChoosing] = useState(false)
  const [open, setOpen] = useState(false)
  const beside = picks.slice(0, most)
  const results = useQueries({ queries: beside.map(({ id }) => ({ queryKey: ['pg', id], queryFn: () => api(`/pgs/${id}`) })) })
  const columns = beside.map((pick, i) => ({ ...pick, data: results[i].data?.pg, gone: results[i].error?.status === 404 }))
  const failed = results.find((r) => r.isError && r.error.status !== 404 && !r.data)
  const loading = useLoading(results.some((r) => r.isPending))

  const rows = loading ? [] : compareRows(t, columns.map((pg) => pg.data))
  const [other, same] = [rows.filter((row) => !row.same), rows.filter((row) => row.same)]
  const choose = () => setChoosing(true)
  return (
    <Page title={t('compare.title')} className="min-h-svh">
      <CompareSky title={columns.length > 1 ? t('compare.title', { count: columns.length }) : t('compare.title')} columns={columns} most={most} phone={phone} onChange={choose}>
        {!columns.length && <><p>{t(phone ? 'compare.emptyPhone' : 'compare.empty')}</p><button type="button" className="btn" aria-haspopup="dialog" onClick={choose}>{t('compare.start')}</button></>}
      </CompareSky>
      {columns.length > 0 && (
        <div className="compare-white">
          {failed && !loading ? <Problem title={t('find.failed')} error={failed.error} retry={() => results.forEach((r) => r.isError && r.refetch())} />
            : loading ? <Shapes>{[1, 2, 3, 4, 5].map((n) => <b key={n} className="sk h-6! my-4!" />)}</Shapes> : (
              <>
                {!other.length && same.length > 0 && <p className="compare-same">{t(knowNothing(t, rows) ? 'compare.knowNothing' : 'compare.allSame')}</p>}
                <CompareRows rows={open || !other.length ? [...other, ...same] : other} columns={columns} />
                <div className="compare-acts">
                  {other.length > 0 && same.length > 0 && <Pane arrow="down" className={open ? 'turned' : ''} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t('compare.hideSame') : t('compare.same', { count: same.length })}</Pane>}
                  <Pane aria-haspopup="dialog" onClick={choose}>{t('compare.change')}</Pane>
                </div>
              </>
            )}
        </div>
      )}
      <PickSheet picks={beside} open={choosing} onClose={() => setChoosing(false)} />
    </Page>
  )
}
