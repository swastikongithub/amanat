import { useQueries, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Field } from '../components/Field.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { api } from '../lib/api.js'
import { best } from '../lib/best.js'
import { inr } from '../lib/format.js'
import { MOST, togglePick, usePicks } from '../lib/picks.js'

export default function Compare() {
  const { t } = useTranslation()
  const picks = usePicks()
  const all = useQuery({ queryKey: ['pgs', 'sort=cost'], queryFn: () => api('/pgs?sort=cost') })
  const results = useQueries({ queries: picks.map(({ id }) => ({ queryKey: ['pg', id], queryFn: () => api(`/pgs/${id}`) })) })

  const columns = Array.from({ length: MOST }, (_, i) => picks[i] && { ...picks[i], ...results[i] })
  const failed = results.find((r) => r.isError && r.error.status !== 404)
  const facts = t('facts', { returnObjects: true })
  const notKnown = t('common.notKnown')
  const rating = ({ record: r }) => (r?.rating != null ? `${r.rating.toFixed(1)}${r.tier === 'early' ? ` (${t('compare.early')})` : ''}` : t(r?.cases ? 'find.tooFew' : r?.tier === 'few' ? 'find.few' : 'find.noRecords'))
  // name of the row, what to show, the number that decides which is best, the word for best, and whether more is better
  const rows = [
    [t('find.deposit'), rating, (p) => p.record?.rating, t('compare.best'), true],
    [t('compare.back'), (p) => (p.record?.cases ? t('compare.of', { full: p.record.full, count: p.record.cases }) : notKnown)],
    [t('find.wait'), (p) => (p.record?.wait != null ? t('find.days', { count: p.record.wait }) : notKnown), (p) => p.record?.wait, t('compare.fastest')],
    [t('find.realCost'), (p) => (p.cost ? t('compare.real', { amount: inr(p.cost.total), count: p.cost.students }) : p.rent ? t('compare.advertised', { amount: inr(p.rent) }) : notKnown), (p) => p.cost?.total, t('compare.lowest')],
    [t('compare.depositToPay'), (p) => (p.deposit ? inr(p.deposit) : notKnown), (p) => p.deposit, t('compare.lowest')],
    [t('find.reviews'), ({ reviews: r }) => (r?.score ? t('compare.score', { score: r.score.toFixed(1), count: r.count }) : t(r?.count ? 'find.noScore' : 'find.noReviews')), (p) => p.reviews?.score, t('compare.best'), true],
    [t('compare.walk'), (p) => (p.walkMinutes != null ? t('compare.minutes', { count: p.walkMinutes }) : notKnown), (p) => p.walkMinutes, t('compare.shortest')],
    ...Object.entries(facts).map(([key, name]) => [name, (p) => p.facts[key] ?? t('common.notKnownYet')]),
  ]
  const options = (all.data?.pgs ?? []).filter((p) => !picks.some((x) => x.id === p.id))
  const add = (e) => { const pg = options.find((p) => p.id === e.target.value); if (pg) togglePick(pg) }

  return (
    <Page title={t('compare.title')} className={results.some((r) => r.isPending) || all.isPending ? 'w page min-h-svh' : 'w page'}>
      <h1>{t('compare.title')}</h1>
      {failed && <Problem title={t('find.failed')} error={failed.error} retry={() => results.forEach((r) => r.refetch())} />}
      {all.isError && !failed && <Problem title={t('find.failed')} error={all.error} retry={() => all.refetch()} />}
      <div className="scroll-x mt-8" role="region" aria-label={t('compare.table')} tabIndex={0}>
        <table className="t sides">
          <thead>
            <tr>
              <td />
              {columns.map((c, i) => (
                <th scope="col" key={c?.id ?? i}>
                  {c ? (
                    <>
                      <Link className="lnk side-name" to={`/pgs/${c.id}`}>{c.data?.pg.name ?? c.name}</Link>
                      <span className="s block font-normal">
                        {c.data ? `${t(`type.${c.data.pg.type}`)}, ${c.data.pg.area}` : c.error?.status === 404 ? t('compare.gone') : <b className="sk w-30" />}
                      </span>
                      <button className="lnk s font-normal" onClick={() => togglePick(c)} aria-label={t('compare.removeLabel', { name: c.name })}>{t('compare.remove')}</button>
                    </>
                  ) : (
                    <Field label={t('compare.add')} as="select" value="" onChange={add} options={[['', t('compare.choose')], ...options.map((p) => [p.id, p.name])]} />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, show, number, word, more]) => {
              const first = number ? best(columns.map((c) => c?.data && number(c.data.pg)), { lowest: !more }) : -1
              return (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {columns.map((c, i) => (
                    <td key={c?.id ?? i}>
                      {c?.data && <span className={i === first ? 'font-semibold' : undefined}>{show(c.data.pg)}</span>}
                      {i === first && <span className="s block text-blue">{word}</span>}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Page>
  )
}
