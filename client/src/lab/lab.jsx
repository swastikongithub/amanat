// Three directions for the redesign, to look at in development only. App.jsx leaves this folder out of the live build.
import { Suspense, lazy } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import { stored } from '../lib/stored.js'
import fixtures from './fixtures.json'

export const TODAY = fixtures.today
export const MOMENTS = ['new', 'living', 'waiting', 'late', 'back']

const choice = stored('amanat.lab', { ratings: true, moment: 'late', bar: true }, 'sessionStorage')
// ?ratings=off, ?moment=late and ?bar=0 in the address set the same switches, for links and screenshots.
const asked = new URLSearchParams(window.location.search)
choice.set((old) => ({
  ratings: asked.has('ratings') ? asked.get('ratings') !== 'off' : old.ratings,
  moment: MOMENTS.includes(asked.get('moment')) ? asked.get('moment') : old.moment,
  bar: asked.has('bar') ? asked.get('bar') !== '0' : old.bar,
}))
export const useLab = choice.use

// The same answers as GET /api/pgs and GET /api/pgs/:id, with the filters and orders of server/src/routes/pgs.js.
const TIERS = { stars: 0, early: 0, counts: 1, few: 2, none: 3 }
const ORDER = {
  cost: (b) => b.cost?.total ?? b.rent,
  walk: (b) => b.walkMinutes,
  deposit: (b) => TIERS[b.record.tier] * 10 - (b.record.rating ?? 0),
  reviews: (b) => (b.reviews.score ? -b.reviews.score : undefined),
}
const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function usePgs({ q = '', area = '', who = '', max = '', sort } = {}) {
  const { ratings } = useLab()
  const order = ORDER[ratings ? sort ?? 'deposit' : ['deposit', 'reviews'].includes(sort) ? 'cost' : sort ?? 'cost']
  const all = fixtures[ratings ? 'on' : 'off'].list
  const pgs = all
    .filter((b) => (!area || b.area === area) && (!who || [who, 'co-living'].includes(b.type)) && plain(q).split(' ').every((w) => plain(`${b.name} ${b.area}`).includes(w))
      && (!max || (b.cost?.total ?? b.rent ?? Infinity) <= max * 100))
    .sort((a, b) => (order(a) ?? Infinity) - (order(b) ?? Infinity) || a.name.localeCompare(b.name))
  return { total: pgs.length, pgs, all, ratings }
}

export const usePg = (id) => fixtures[useLab().ratings ? 'on' : 'off'].pages[id]
export const useStay = () => fixtures.stays[useLab().moment]

function Bar() {
  const { ratings, moment, bar } = useLab()
  const { pathname } = useLocation()
  if (!bar) return null
  const here = pathname.split('/')[2]
  const set = (part) => choice.set((old) => ({ ...old, ...part }))
  return (
    <details className="lab-bar">
      <summary>Lab</summary>
      <div>
        <p>{['a', 'b', 'c'].map((d) => <Link key={d} to={`/lab/${d}`} reloadDocument aria-current={d === here ? 'page' : undefined}>{d.toUpperCase()}</Link>)}</p>
        <p><Link to={`/lab/${here}`}>Find a PG</Link><Link to={`/lab/${here}/me`}>My deposit</Link></p>
        <label><input type="checkbox" checked={ratings} onChange={(e) => set({ ratings: e.target.checked })} /> Ratings on</label>
        <label>My deposit is <select value={moment} onChange={(e) => set({ moment: e.target.value })}>{MOMENTS.map((m) => <option key={m}>{m}</option>)}</select></label>
      </div>
    </details>
  )
}

// Each direction is one component with its own <Routes>: "", "pgs/:id" and "me".
const DIRECTIONS = { a: lazy(() => import('./a/index.jsx')), b: lazy(() => import('./b/index.jsx')), c: lazy(() => import('./c/index.jsx')) }

export default function Lab() {
  return (
    <>
      <style>{`.lab-bar{position:fixed;left:0;top:38%;z-index:9999;font:14px/1.4 system-ui,sans-serif;color:#fff;background:#111;border-radius:0 8px 8px 0}
.lab-bar summary{cursor:pointer;list-style:none;writing-mode:vertical-rl;padding:12px 5px;min-height:44px}.lab-bar[open] summary{writing-mode:initial;padding:10px 14px}
.lab-bar div{display:grid;gap:12px;padding:0 14px 14px}.lab-bar p{display:flex;gap:16px}.lab-bar a{text-decoration:underline;color:#fff}.lab-bar a[aria-current]{font-weight:700;text-decoration:none}.lab-bar select{background:#fff;color:#111;padding:2px 4px}`}</style>
      <Suspense fallback={null}>
        <Routes>
          <Route index element={<Navigate to="a" replace />} />
          {Object.entries(DIRECTIONS).map(([name, View]) => <Route key={name} path={`${name}/*`} element={<View />} />)}
        </Routes>
      </Suspense>
      <Bar />
    </>
  )
}
