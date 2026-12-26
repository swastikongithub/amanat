import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { NO_FILTERS, chosenWords, orderOf } from '../lib/find.js'
import { MOST_PANES } from '../lib/light.js'
import { whenIdle } from '../lib/motion.js'
import { Button } from './Button.jsx'
import { FitSheet } from './FitSheet.jsx'
import { Icon } from './Icon.jsx'
import { Lights } from './Lights.jsx'
import { Page } from './Page.jsx'
import { Pane } from './Pane.jsx'
import { LoadingCard, PhoneCard } from './PhoneCard.jsx'

// Search has its place here, because a phone does not show the header of the site on this page. Its code comes when the page can be used.
function SearchButton() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [Search, setSearch] = useState(null)
  const load = () => import('./Search.jsx').then((m) => setSearch(() => m.Search), () => {})
  useEffect(() => whenIdle(load), [])
  return (
    <>
      <Pane className="square find-search" data-tour="search" aria-label={t('nav.search')} aria-haspopup="dialog" onClick={() => { setOpen(true); if (!Search) load() }}>
        <Icon name="search" />
      </Pane>
      {Search && <Search open={open} onClose={() => setOpen(false)} />}
    </>
  )
}

// The light of the first card rises once, when someone opens the list for the first time in a visit.
let opened = false

// Why there is no PG, under a small sky with clear glass, and the steps that help.
const Instead = ({ sky, title, text, role, children }) => (
  <section className="find-instead" role={role}>
    <Lights sky={sky} panes={null} />
    <h2>{title}</h2>
    <p>{text}</p>
    {children}
  </section>
)

// Find a PG on a phone: one question, "Which one?". A few words, one field that says what is chosen, and one large picture for each PG. See design/light/find-phone.
export function FindPhone(find) {
  const { pgs, skies, filters, filtered, sort, asked, usual, orders, total, whole, lights } = find
  const { loading, error, trying, retry, offline, note, ways, onChange } = find
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  useEffect(() => { opened ||= pgs.length > 0 }, [pgs])
  const none = !loading && !error && !pgs.length
  const mixed = pgs.some((pg) => pg.cost)
  // More students than panes: then a light is not one student, and the line says something else that is true.
  const one = lights && pgs.every((pg) => !pg.record?.cases || pg.record.cases <= MOST_PANES)

  const chosen = Object.values(filters).filter(Boolean).length
  const title = none && filtered ? t(`find.noFit.${chosen}`) : total ? t('find.near', { count: total }) : t('find.nearAll')
  // The line under the title. It is empty where there is nothing to say, such as the order of one PG, and keeps its place.
  const say = () => {
    if (note) return note
    if (error && filtered) return t('find.kept')
    if (none && filtered) return whole && t('find.inAll', { count: whole })
    if (one) return t('find.light')
    return (loading ? lights === false : total > 1) && t(`find.order.${orderOf(sort, pgs)}`)
  }
  const line = say()

  const instead = () => {
    if (error) {
      const why = offline ? 'common.offlineText' : error.status === 429 ? 'common.tooMany' : error.status >= 500 ? 'find.again' : 'common.ourFault'
      return (
        <Instead sky="Slate" role="alert" title={t(offline ? 'common.offline' : 'find.failed')} text={t(why)}>
          <Button busy={trying} onClick={retry}>{t('common.tryAgain')}</Button>
        </Instead>
      )
    }
    if (!filtered) return <Instead sky="Plum" title={t('find.empty')} text={t('find.emptyText')}><Link className="btn" to="/pgs/new">{t('find.tell')}</Link></Instead>
    const [first, second] = ways
    return (
      <Instead sky="Plum" title={t(chosen > 1 ? 'find.changeOne' : 'find.changeIt')} text={first?.why}>
        <button type="button" className="btn" onClick={() => onChange(first?.change ?? NO_FILTERS)}>{first?.action ?? t('find.clear')}</button>
        {second && <button type="button" className="btn2" onClick={() => onChange(second.change)}>{second.action}</button>}
      </Instead>
    )
  }
  return (
    <Page title={t('find.title')} className="find-phone min-h-svh">
      <header className="find-top">
        <h1 aria-live="polite">{title}</h1>
        <p role={note ? 'status' : undefined}>{line || '\u00a0'}</p>
        <SearchButton />
        <Pane className="find-field" data-tour="filter" aria-haspopup="dialog" aria-describedby="find-field-is" onClick={() => setOpen(true)}>
          <span>{chosenWords(t, filters)}</span><Icon name="filters" />
        </Pane>
        <span id="find-field-is" hidden>{t('find.field')}</span>
      </header>
      {loading ? <LoadingCard /> : pgs.length === 0 ? instead() : (
        <>
          <ul className="big-cards" aria-label={t('find.pgs')}>
            {pgs.map((pg, i) => <PhoneCard key={pg.id} pg={pg} sky={skies.get(pg.id)} mixed={mixed} first={!i && !opened} tour={i ? undefined : 'pg'} />)}
          </ul>
          {total > pgs.length && <p className="find-more">{t('find.firstOnes', { shown: pgs.length, count: total })}</p>}
          <p className="find-more">{t('find.missing')} <Pane quiet arrow="next" to="/pgs/new">{t('find.tell')}</Pane></p>
        </>
      )}
      <FitSheet open={open} filters={{ ...filters, sort: asked }} usual={usual} orders={orders} total={total} onChange={onChange} onClose={() => setOpen(false)} />
    </Page>
  )
}
