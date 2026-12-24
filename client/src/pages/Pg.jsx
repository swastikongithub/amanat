import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Icon } from '../components/Icon.jsx'
import { Shapes, useLoading } from '../components/Loading.jsx'
import { Page } from '../components/Page.jsx'
import { PgRecord } from '../components/PgRecord.jsx'
import { PgQuestions, PgReviews } from '../components/PgReviews.jsx'
import { Problem } from '../components/Problem.jsx'
import { api } from '../lib/api.js'
import { inr, showDate } from '../lib/format.js'
import { lastSearch } from '../lib/pgList.js'
import { togglePick, usePicks } from '../lib/picks.js'
import NotFound from './NotFound.jsx'

function Share({ name }) {
  const { t } = useTranslation()
  const [text, setText] = useState('pg.share')
  const share = async () => {
    const link = { title: name, url: window.location.href }
    try {
      // Phones have their own share menu, with WhatsApp in it.
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share(link)
      await navigator.clipboard.writeText(link.url)
      setText('pg.copied')
    } catch (err) {
      if (err.name !== 'AbortError') setText('pg.copyFailed')
    }
  }
  return <button className="btn2" onClick={share}><span aria-live="polite">{t(text)}</span></button>
}

function Loading() {
  const { t } = useTranslation()
  return (
    <Page title={t('common.loading')} className="w pt-4 pb-18 min-h-svh">
      <Shapes>
        <b className="sk w-20" /><b className="sk mt-8 h-10 w-72 max-w-full" /><b className="sk w-80 max-w-full" />
        <div className="two mt-18">
          <div>{[1, 2, 3].map((n) => <div key={n} className="sec"><b className="sk h-7 w-72 max-w-full" /><b className="sk h-5 w-full" /></div>)}</div>
          <div className="side"><b className="sk h-5 w-40" /><b className="sk" /><b className="sk" /><b className="sk" /></div>
        </div>
      </Shapes>
    </Page>
  )
}

export default function Pg() {
  const { t } = useTranslation()
  const { id } = useParams()
  const picks = usePicks()
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['pg', id], queryFn: () => api(`/pgs/${id}`) })
  if (useLoading(isPending)) return <Loading />
  if (error?.status === 404) return <NotFound />
  if (error) return <Page title={t('pg.failed')}><Problem as="h1" title={t('pg.failed')} error={error} retry={refetch} /></Page>

  const { pg } = data
  const picked = picks.some((p) => p.id === pg.id)
  const about = [t('pg.sub', { type: t(`type.${pg.type}`), area: pg.area }), pg.walkMinutes != null && t('pg.walk', { count: pg.walkMinutes })].filter(Boolean).join(', ')
  const start = `/me/start?pg=${pg.id}`
  const tabs = [['deposit', 'tabDeposit'], ['reviews', 'tabReviews'], ['cost', 'tabCost'], ['rules', 'tabRules'], ...(pg.questions ? [['questions', 'tabQuestions']] : [])]
  return (
    <Page title={pg.name} className="w pt-4 pb-18">
      <Link className="lnk back" to={`/pgs${lastSearch.get()}`}><Icon name="back" /><span>{t('pg.back')}</span></Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="wrap-anywhere">{pg.name}</h1>
          <p className="mt-2">{about}{pg.operator && (pg.record ? <>. {t('pg.runByOnly')} <Link className="lnk min-h-6.5" to={`/owners/${pg.operator.id}`}>{pg.operator.name}</Link></> : `. ${t('pg.runBy', { name: pg.operator.name })}`)}</p>
          {pg.earlierNames.length > 0 && <p className="s">{t('pg.earlier', { names: pg.earlierNames.join(', ') })}</p>}
        </div>
        <div className="flex gap-3">
          <button className="btn2" aria-pressed={picked} onClick={() => togglePick(pg)}>{t(picked ? 'pg.added' : 'pg.compare')}</button>
          <Share name={pg.name} />
        </div>
      </div>
      <nav aria-label={t('pg.onPage')} className="tabs mt-4 mb-8">
        {tabs.map(([to, key]) => <a key={to} href={`#${to}`}>{t(`pg.${key}`)}</a>)}
      </nav>
      {pg.status !== 'confirmed' && <p className="note mb-4">{t(`pg.${pg.status}`)}</p>}
      <p className="note mb-10">{t('pg.noPhotos')}</p>
      <div className="two">
        <div>
          <section className="sec" id="deposit">
            <h2>{t('pg.deposit')}</h2>
            {pg.record ? <><PgRecord record={pg.record} operator={pg.operator} />{pg.says && <div className="note mt-6"><h3>{t('pg.ownerSays')}</h3><p className="mt-1 whitespace-pre-line wrap-anywhere">{pg.says}</p></div>}</> : <><p className="lead mt-3">{t('pg.noRecord')}</p><Link className="lnk mt-3" to="/how">{t('pg.method')}</Link></>}
          </section>
          {pg.reviews ? <PgReviews pg={pg} /> : (
            <section className="sec" id="reviews">
              <h2>{t('pg.reviews')}</h2>
              <p className="lead mt-3">{t('pg.noReviews')}</p>
            </section>
          )}
          <section className="sec" id="cost">
            <h2>{t('pg.cost')}</h2>
            {pg.cost ? (
              <>
                <p className="lead mt-3">{pg.rent ? t('pg.realCost', { amount: inr(pg.cost.total), advertised: inr(pg.rent) }) : t('pg.realCostOnly', { amount: inr(pg.cost.total) })} {t('pg.average', { count: pg.cost.students })}</p>
                <dl className="kv mt-6 max-w-110">
                  {Object.entries(pg.cost.parts).filter(([, v]) => v).map(([key, v]) => <div key={key} className="contents"><dt>{t(`rent.${key}`)}</dt><dd className="font-normal">{inr(v)}</dd></div>)}
                  <dt className="-mr-6 border-t border-line pt-2 font-semibold">{t('rent.total')}</dt><dd className="border-t border-line pt-2">{inr(pg.cost.total)}</dd>
                </dl>
              </>
            ) : <p className="lead mt-3">{pg.rent ? t('pg.advertised', { amount: inr(pg.rent) }) : t('pg.noRent')}</p>}
            {pg.rentDate && <p className="s mt-2">{t('pg.advertisedOn', { amount: inr(pg.rent), date: showDate(pg.rentDate) })}</p>}
          </section>
          <section className={pg.questions ? 'sec' : 'sec pb-0'} id="rules">
            <h2>{t('pg.rules')}</h2>
            <dl className="fact mt-5">
              {Object.entries(t('facts', { returnObjects: true })).map(([key, name]) => (
                <div key={key}><dt>{name}</dt><dd>{pg.facts[key] ?? <span className="text-soft">{t('common.notKnownYet')}</span>}</dd></div>
              ))}
            </dl>
          </section>
          {pg.questions && <PgQuestions pg={pg} />}
        </div>
        <aside className="side" aria-label={t('pg.beforeAside')}>
          <h3>{t('pg.moving')}</h3>
          <dl className="kv mt-3">
            <dt>{t('pg.month')}</dt><dd>{pg.cost || pg.rent ? inr(pg.cost?.total ?? pg.rent) : t('common.notKnownYet')}</dd>
            <dt>{t('pg.once')}</dt><dd>{pg.deposit ? inr(pg.deposit) : t('common.notKnownYet')}</dd>
            <dt>{t('pg.due')}</dt><dd>{t('pg.dueValue')}</dd>
          </dl>
          <p className="s mt-3">{t('pg.dueNote')}</p>
          <Link className="btn wide-only mt-5 w-full" to={start}>{t('pg.movingIn')}</Link>
          <p className="s mt-3">{t('pg.free')}</p>
          <h3 className="mt-7">{t('pg.before')}</h3>
          <ul className="mt-1">
            {t('checks', { returnObjects: true }).map((text) => (
              <li key={text}><label className="flex gap-3 py-2.5"><input className="ck mt-0.5" type="checkbox" /><span>{text}</span></label></li>
            ))}
          </ul>
        </aside>
      </div>
      <div className="stick"><Link className="btn w-full" to={start}>{t('pg.movingIn')}</Link></div>
    </Page>
  )
}
