import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ComparePick } from '../components/CompareTray.jsx'
import { Icon } from '../components/Icon.jsx'
import { ON_SKY, Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { PgBar } from '../components/PgBar.jsx'
import { PgBefore, PgCost, PgRules } from '../components/PgFacts.jsx'
import { PgFirst } from '../components/PgFirst.jsx'
import { PgQuestions } from '../components/PgQuestions.jsx'
import { RecordSheet } from '../components/PgRecord.jsx'
import { PgReviews } from '../components/PgReviews.jsx'
import { hasLights } from '../lib/facts.js'
import { usePg } from '../lib/pg.js'
import { lastSearch } from '../lib/pgList.js'
import { growing } from '../lib/pressed.js'
import { useSections } from '../lib/sections.js'
import { shownSky } from '../lib/skies.js'
import NotFound from './NotFound.jsx'

function Share({ name }) {
  const { t } = useTranslation()
  const [text, setText] = useState('pg.share')
  const share = async () => {
    const link = { title: name, url: window.location.origin + window.location.pathname }
    try {
      // Phones have their own share menu, with WhatsApp in it.
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share(link)
      await navigator.clipboard.writeText(link.url)
      setText('pg.copied')
    } catch (err) {
      if (err.name !== 'AbortError') setText('pg.copyFailed')
    }
  }
  return <button type="button" onClick={share}><span aria-live="polite">{t(text)}</span></button>
}

// To the list with its choices. Someone who came from there goes back to the same place in it.
function Back() {
  const { t } = useTranslation()
  const { state } = useLocation()
  const navigate = useNavigate()
  const go = (e) => {
    if (!state?.list || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    navigate(-1 - (state.steps ?? 0))
  }
  return <Link className="pg-back" to={`/pgs${lastSearch.get()}`} aria-label={t('pg.back')} title={t('pg.back')} onClick={go}><Icon name="back" /></Link>
}

// Grey shapes in the places of the sections that a list knows nothing about.
const Rest = () => <Shapes className="py-10">{[1, 2, 3].map((n) => <div key={n} className="mb-14"><b className="sk h-7! w-72 max-w-full" /><b className="sk" /><b className="sk w-3/4" /></div>)}</Shapes>

function OnePg({ id }) {
  const { t } = useTranslation()
  const { state } = useLocation()
  const [open, setOpen] = useState(false)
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

  const start = `/me/start?pg=${id}`
  const offline = error?.status === 0
  const problem = error && !pg && !loading && {
    title: t(offline ? 'common.offline' : 'pg.failed'),
    text: t(offline ? 'common.offlineText' : error.status === 429 ? 'common.tooMany' : 'common.ourFault'),
    action: <button type="button" className="btn" onClick={() => refetch()}>{t('common.tryAgain')}</button>,
  }
  const links = <><Back />{pg && <div className="pg-tools nav"><Share name={pg.name} /><ComparePick pg={pg} /></div>}</>
  return (
    <Page title={pg?.name ?? problem?.title ?? t('common.loading')} className={pg ? 'pg' : 'pg min-h-svh'}>
      <PgFirst
        pg={pg} coming={!whole && !error} savedAt={savedAt} sky={shownSky(state, id)} start={start} links={links} problem={problem} arrives={arrives} drawn={drawn} onRecord={() => setOpen(true)}
        sections={{ names, now, past }}
      />
      {pg && (
        <>
          <PgBar pg={pg} names={names} now={now} shown={past} start={start} />
          <div className="w two pg-white">
            <PgCost pg={pg} whole={whole} failed={!!error} />
            <PgBefore start={start} alone={!past} />
            <div className="pg-rest">
              {all ? <>{pg.reviews && <PgReviews pg={pg} />}<PgRules pg={pg} />{pg.questions && <PgQuestions pg={pg} />}</>
                : error ? <div role="alert" className="note"><p>{t(offline ? 'common.offline' : 'pg.restFailed')}. {offline && t('pg.rest')}</p><button type="button" className="lnk" onClick={() => refetch()}>{t('common.tryAgain')}</button></div>
                  : <Rest />}
            </div>
          </div>
          <div className="stick"><Link className="btn w-full" to={start}>{t('pg.movingIn')}</Link></div>
          {hasLights(pg) && <RecordSheet pg={pg} open={open} onClose={() => setOpen(false)} />}
        </>
      )}
    </Page>
  )
}

// Another PG is another page: nothing that was open or touched stays.
export default function Pg() {
  const { id } = useParams()
  return <OnePg key={id} id={id} />
}
