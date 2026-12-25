import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useParams } from 'react-router'
import { ComparePick } from '../components/CompareTray.jsx'
import { ON_SKY, Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { Pane } from '../components/Pane.jsx'
import { PgBar } from '../components/PgBar.jsx'
import { PgBefore, PgCost, PgRules } from '../components/PgFacts.jsx'
import { PgFirst } from '../components/PgFirst.jsx'
import { Back, Share } from '../components/PgLinks.jsx'
import { PgPhone } from '../components/PgPhone.jsx'
import { PgQuestions } from '../components/PgQuestions.jsx'
import { RecordSheet } from '../components/PgRecord.jsx'
import { PgReviews } from '../components/PgReviews.jsx'
import { hasLights } from '../lib/facts.js'
import { usePg } from '../lib/pg.js'
import { usePhone } from '../lib/phone.js'
import { growing } from '../lib/pressed.js'
import { useSections } from '../lib/sections.js'
import { shownSky } from '../lib/skies.js'
import NotFound from './NotFound.jsx'

// Grey shapes in the places of the sections that a list knows nothing about.
const Rest = () => <Shapes className="py-10">{[1, 2, 3].map((n) => <div key={n} className="mb-14"><b className="sk h-7! w-72 max-w-full" /><b className="sk" /><b className="sk w-3/4" /></div>)}</Shapes>

// From 761 px on. first: what both layouts need for the first screen. failed: words and a button, when the rest will not come now.
function PgWide({ pg, whole, failed, all, start, names, now, past, ...first }) {
  const [open, setOpen] = useState(false)
  const links = <><Back />{pg && <div className="pg-tools"><Share name={pg.name} /><ComparePick pg={pg} /></div>}</>
  return (
    <>
      <PgFirst pg={pg} start={start} links={links} onRecord={() => setOpen(true)} sections={{ names, now, past }} {...first} />
      {pg && (
        <>
          <PgBar pg={pg} names={names} now={now} shown={past} start={start} />
          <div className="w two pg-white">
            <PgCost pg={pg} whole={whole} failed={!!failed} />
            <PgBefore start={start} alone={!past} />
            <div className="pg-rest">
              {all ? <>{pg.reviews && <PgReviews pg={pg} />}<PgRules pg={pg} />{pg.questions && <PgQuestions pg={pg} />}</> : failed || <Rest />}
            </div>
          </div>
          {hasLights(pg) && <RecordSheet pg={pg} open={open} onClose={() => setOpen(false)} />}
        </>
      )}
    </>
  )
}

function OnePg({ id }) {
  const { t } = useTranslation()
  const { state } = useLocation()
  const phone = usePhone()
  const [arrives] = useState(() => !!state?.list && growing())
  const { data, known, savedAt, whole, error, isPending, refetch } = usePg(id)
  const loading = useLoading(isPending && !known, ON_SKY)
  const pg = loading ? undefined : known
  // The words come first. The sky, the glass and the sections further down follow a frame later: together they take a slow phone a third of a second.
  const something = !!(pg || error)
  const [drawn, setDrawn] = useState(something)
  useEffect(() => {
    if (drawn) return
    const wait = setTimeout(() => setDrawn(true), something ? 0 : ON_SKY)
    return () => clearTimeout(wait)
  }, [something, drawn])
  const all = whole && !loading && drawn
  const names = ['deposit', 'cost', ...(pg?.reviews && (whole || pg.reviews.count > 0) ? ['reviews'] : []), 'rules', ...(data?.pg.questions ? ['questions'] : [])]
  const { now, past } = useSections(names, all)
  if (error?.status === 404) return <NotFound />

  const offline = error?.status === 0
  const again = () => refetch()
  const problem = error && !pg && !loading && {
    title: t(offline ? 'common.offline' : 'pg.failed'),
    text: t(offline ? 'common.offlineText' : error.status === 429 ? 'common.tooMany' : 'common.ourFault'),
    action: <button type="button" className="btn" onClick={again}>{t('common.tryAgain')}</button>,
  }
  const failed = error && (
    <div role="alert">
      <p>{t(offline ? 'common.offline' : 'pg.restFailed')}{offline && `. ${t('pg.rest')}`}</p>
      <Pane className="mt-4" onClick={again}>{t('common.tryAgain')}</Pane>
    </div>
  )
  const both = { pg, whole, failed, all, problem, savedAt, arrives, drawn, coming: !whole && !error, sky: shownSky(state, id), start: `/me/start?pg=${id}` }
  return (
    <Page title={pg?.name ?? problem?.title ?? t('common.loading')} className={pg ? 'pg' : 'pg min-h-svh'}>
      {phone ? <PgPhone {...both} /> : <PgWide {...both} names={names} now={now} past={past} />}
    </Page>
  )
}

// Another PG is another page: nothing that was open or touched stays.
export default function Pg() {
  const { id } = useParams()
  return <OnePg key={id} id={id} />
}
