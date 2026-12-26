import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { aboutOf, hasLights } from '../lib/facts.js'
import { costOf } from '../lib/find.js'
import { inr } from '../lib/format.js'
import { rulesOf } from '../lib/pg.js'
import { usePicks } from '../lib/picks.js'
import { usePicker } from './CompareTray.jsx'
import { Shapes } from './Loading.jsx'
import { Night } from './Night.jsx'
import { Pane } from './Pane.jsx'
import { Checks, CostParts, Lines, RuleList, costWords } from './PgFacts.jsx'
import { PgPhoneFirst } from './PgPhoneFirst.jsx'
import { QuestionList } from './PgQuestions.jsx'
import { DepositsSheet } from './PgRecord.jsx'
import { ReviewList, Scores, WriteReview, stayedOf } from './PgReviews.jsx'
import { Row } from './Row.jsx'
import { Sheet } from './Sheet.jsx'

const SHOWN = 3 // facts on the page. All of them stand in a sheet

const Part = ({ id, title, children }) => <section className="pg-part" id={id} tabIndex={-1} aria-label={title}><h2>{title}</h2>{children}</section>
const Open = ({ onClick, children }) => <Pane className="mt-5" arrow="next" aria-haspopup="dialog" onClick={onClick}>{children}</Pane>

function Cost({ pg, whole, failed, onOpen }) {
  const { t } = useTranslation()
  const month = costOf(pg)
  return (
    <Part id="cost" title={t('pg.cost')}>
      {month && <p className="pg-big">{inr(month)}</p>}
      <p className="pg-soft mt-2">{costWords(t, pg).join(' ')}</p>
      {whole ? <Open onClick={onOpen}>{t(pg.cost ? 'pg.inIt' : 'pg.toPay')}</Open> : !failed && <b className="sk mt-5 h-11! w-44" />}
    </Part>
  )
}

function Reviews({ pg, onOpen }) {
  const { t } = useTranslation()
  const { score, count, list: [first] } = pg.reviews
  return (
    <Part id="reviews" title={t('pg.reviews')}>
      {score && <p className="pg-big">{score.toFixed(1)}</p>}
      <p className="pg-soft mt-2">{score ? t('reviews.lead', { count }) : count ? t('reviews.fewLead', { count }) : t('reviews.none')}</p>
      {first && <div className="mt-6"><p className="pg-voice">{first.text}</p><p className="s mt-2">{stayedOf(t, first)}</p></div>}
      {first ? <Open onClick={onOpen}>{t(count === 2 ? 'reviews.both' : 'reviews.all', { count })}</Open> : <p className="mt-5"><WriteReview pg={pg} /></p>}
    </Part>
  )
}

function Rules({ pg, onOpen }) {
  const { t } = useTranslation()
  const all = rulesOf(t, pg)
  const known = all.filter(([key, , value]) => value && (key === 'address' || pg.facts[key])).slice(0, SHOWN)
  const walk = pg.walkMinutes != null && ` ${t('pg.walkTo', { count: pg.walkMinutes })}`
  return (
    <Part id="rules" title={t('pg.rules')}>
      <p className="pg-soft mt-2">{aboutOf(t, pg)}.{walk}</p>
      {known.length ? <Lines className="pg-few" rows={known.map(([, name, value]) => [name, value])} /> : <p className="mt-5">{t('pg.noRules')}</p>}
      <Pane className="mt-3" arrow="next" aria-haspopup="dialog" aria-label={t('pg.allRulesLabel', { count: all.length })} onClick={onOpen}>{t('pg.allRules', { count: all.length })}</Pane>
    </Part>
  )
}

// The two ways on: what others asked, and another PG beside this one.
function More({ pg, onQuestions }) {
  const { t } = useTranslation()
  const picks = usePicks()
  const pick = usePicker()
  const compare = () => { if (!picks.some((p) => p.id === pg.id)) pick(pg) }
  return (
    <section className="pg-part pg-more" id={pg.questions ? 'questions' : undefined} tabIndex={-1} aria-label={t('pg.more')}>
      <ul>
        {pg.questions && <Row title={t('ask.row', { count: pg.questions.length })} onClick={onQuestions} />}
        <Row to="/compare" title={t('pg.compareWith')} onClick={compare} />
      </ul>
    </section>
  )
}

// It belongs to the bottom edge: what a month costs, and the one main button. Without a cost the button has the whole width.
function PayBar({ pg, start }) {
  const { t } = useTranslation()
  const month = costOf(pg)
  return (
    <div className="stick">
      {month && <p><b>{inr(month)}</b><span>{t(pg.cost ? 'find.month' : 'find.advertised')}</span></p>}
      <Link className="btn" to={start}>{t('pg.movingIn')}</Link>
    </div>
  )
}

// The whole page of one PG on a phone. One control for each question, everything longer opens in a sheet.
// whole: everything about this PG has arrived. failed: what is missing, in words with a button, when it will not come now.
export function PgPhone({ pg, whole, failed, all, start, ...first }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(null)
  const sheet = (name) => ({ open: open === name, onClose: () => setOpen(null) })
  return (
    <>
      <PgPhoneFirst pg={pg} {...first} onDeposits={() => setOpen('deposits')} />
      {pg && (
        <>
          <div className="pg-page">
            <Cost pg={pg} whole={whole} failed={!!failed} onOpen={() => setOpen('cost')} />
            {all ? (
              <>
                {pg.reviews && <Reviews pg={pg} onOpen={() => setOpen('reviews')} />}
                <Rules pg={pg} onOpen={() => setOpen('rules')} />
                <More pg={pg} onQuestions={() => setOpen('questions')} />
              </>
            ) : failed ? <div className="pg-part">{failed}</div>
              : <Shapes className="pg-part">{[1, 2].map((n) => <div key={n} className="mb-14"><b className="sk h-7! w-72 max-w-full" /><b className="sk" /><b className="sk w-3/4" /></div>)}</Shapes>}
            <Night label={t('pg.before')} className="pg-before"><Checks /></Night>
          </div>
          <PayBar pg={pg} start={start} />
          {/* The counts are known from the list already, so their sheet opens without internet too. */}
          {hasLights(pg) && <DepositsSheet pg={pg} {...sheet('deposits')} />}
          {all && (
            <>
              <Sheet title={pg.cost ? t('pg.monthIn', { amount: inr(pg.cost.total) }) : t('pg.toPayTitle')} {...sheet('cost')}><CostParts pg={pg} total /></Sheet>
              {pg.reviews && <Sheet title={t('pg.reviews')} {...sheet('reviews')}><Scores reviews={pg.reviews} /><p className="mt-5"><WriteReview pg={pg} /></p><ReviewList pg={pg} list={pg.reviews.list} /></Sheet>}
              <Sheet title={t('pg.rules')} {...sheet('rules')}><RuleList pg={pg} /></Sheet>
              {pg.questions && <Sheet title={t('ask.title')} {...sheet('questions')}><QuestionList pg={pg} /></Sheet>}
            </>
          )}
        </>
      )}
    </>
  )
}
