import { useState } from 'react'
import { Lights } from '../components/Lights.jsx'
import { Page } from '../components/Page.jsx'
import { groupsOf, panesOf } from '../lib/light.js'
import { PG_SKIES } from '../lib/skies.js'

// Development only: every shared part with all its states, laid out like design/light/parts.jpg. The words are not for visitors.
const COLOURS = [['Ink', '--ink', '#12161D'], ['Soft', '--soft', '#5F6672'], ['Action', '--act', '#1D3FBF'], ['Action pressed', '--act-2', '#17339B'], ['Chosen', '--wash', '#EEF2FD'], ['Fill', '--fill', '#F4F5F7'], ['Line', '--line', '#E4E6EA'], ['Error', '--bad', '#B42318']]
const TYPE = [
  ['The deposit. 88 to 216', 'text-amount', '₹14,000'],
  ['PG name in the row. 58 to 104', 'text-name', 'Test PG 1'],
  ['Answer on the sky. 50 to 76', 'text-answer', '9 of 12 got all of it back'],
  ['One number on white. 58 to 84', 'text-number', '₹7,850'],
  ['Page title. 32/38, phone 28/34', 'text-title', 'Getting your money back'],
  ['Question. 25/31, phone 21/27', 'text-question', 'What will I really pay each month?'],
  ['Part title. 19/26', 'text-part', 'Before you pay'],
  ['Filter sentence. 27/40, phone 21/33', 'text-filter', 'PGs for anyone in both areas'],
  ['Text, buttons, inputs. 17/25', 'text-body', 'Each light is one student'],
  ['Menu and list lines. 16/22', 'text-menu', 'Boys, Law Gate, 7 minutes'],
  ['Notes. 15/21, nothing smaller', 'text-note', 'Checked against a UPI payment'],
]

const row = (text) => text.split(' ').map((kind) => ({ kind, fill: { none: 0, part: 0.42 }[kind] ?? 1 }))
const FOUR = row('onTime onTime late none')
const SKIES = [...PG_SKIES.map((sky) => [sky, sky, FOUR]), ['Ember', 'Ember, late only', row('none none none none')], ['Morning', 'Morning, it came back', row('onTime onTime onTime onTime')], ['Soft morning', 'Soft morning, My deposit', FOUR]]
const GLASS = [['On time', 'Full, warm', row('onTime onTime onTime')], ['Late', 'Full, cool', row('late late late')], ['In part', 'Filled to the share that came back', row('part part part')], ['Nothing', 'Clear dark glass', row('none none none')], ['No records', 'One sheet, no count', null]]

const record = (onTime, late, part, none, parts) => ({ cases: onTime + late + part + none, onTime, late, part, none, parts })
const CARDS = [
  ['0 cases', undefined], ['1 case, not enough', { tier: 'few' }], ['3 cases, a part is half', record(1, 1, 1, 0)], ['5 cases', record(4, 1, 0, 0, [])],
  ['12 cases', record(7, 2, 1, 2, [0.42])], ['21 cases', record(15, 4, 1, 1, [0.3])], ['24 cases', record(12, 6, 4, 2, [0.9, 0.7, 0.4, 0.1])], ['60 cases, in shares', record(38, 12, 6, 4, [0.9, 0.8, 0.6, 0.5, 0.3, 0.1])],
].map(([name, r]) => [name, panesOf(r)])
const TWELVE = panesOf(record(7, 2, 1, 2, [0.42]))
const months = (paid) => Array.from({ length: 12 }, (_, i) => (i < paid ? { kind: 'onTime', fill: 1 } : { kind: 'none', fill: 0 }))

const HERO = 'parts-hero -mx-14 h-225 max-[760px]:-mx-5.5 max-[760px]:h-211'
// The sizes of pg-computer, find-computer, find-computer-no-records and deposit-computer, and of their phone pictures.
const phone = (w) => w < 760
const PG = (w, h) => (phone(w) ? { left: 22, width: w - 44, ground: h * 0.685, tall: h * 0.32, until: 0.5 } : { left: w * 0.393, width: w * 0.434, ground: h * 0.742, tall: h * 0.507 })
const FIND = (w, h) => (phone(w) ? { left: 22, width: w - 44, ground: h * 0.604, tall: h * 0.38, until: 0.25 } : { left: w * 0.3, width: w * 0.37, ground: h * 0.707, tall: h * 0.413, until: 0.25, most: 33 })
const MONTHS = (w, h) => (phone(w) ? { left: 22, width: w - 44, ground: h * 0.7014, tall: h * 0.28, until: 0.5 } : { left: w * 0.625, width: w * 0.328, ground: h * 0.802, tall: h * 0.4356, most: 30, gap: 0.34 })

const KIND = { onTime: 'on time', late: 'late', part: 'in part', none: 'nothing' }
const SHORT = { ...KIND, part: 'part', none: 'none' }
const Counts = ({ panes, place }) => groupsOf(panes, place).map((g) => (
  <p key={g.kind} className="absolute -translate-x-1/2 text-center text-menu whitespace-nowrap text-white" style={{ left: g.middle, top: place.ground + 16 }}><b className="block text-[24px]/[30px] font-medium">{g.count}</b>{(phone(place.scene.width) ? SHORT : KIND)[g.kind]}</p>
))

function TouchedHero() {
  const [at, setAt] = useState(null)
  const say = (i) => (TWELVE[i].fill === 1 ? '₹14,000 back after 12 days' : TWELVE[i].fill ? '₹5,900 of ₹14,000 back' : 'Nothing back')
  return (
    <Lights size="hero" sky="Dusk" panes={TWELVE} place={PG} moving rise="parts" className={HERO} label="9 of 12 students got all of it back" pick={{ value: at, onChange: setAt, label: 'Go through the students', text: say }}>
      {(place) => (
        <>
          <h3 className="absolute left-(--side) top-[27%] w-[33%] max-w-120 text-answer max-[760px]:top-[16%] max-[760px]:w-87.5">9 of 12 got all of it back</h3>
          {at != null && <p className="absolute text-menu font-semibold whitespace-nowrap" style={{ left: place.middle(at), top: place.top - 40 }}>{say(at)}</p>}
          <Counts panes={TWELVE} place={place} />
        </>
      )}
    </Lights>
  )
}

function DepositHero() {
  const [paid, setPaid] = useState(10)
  const [state, setState] = useState('Soft morning')
  const [panes, setPanes] = useState(() => months(10))
  const go = (sky, count) => { setState(sky); setPaid(count); setPanes(months(count)) }
  return (
    <>
      <Lights size="hero" sky={state} panes={panes} place={MONTHS} moving lasts={state === 'Morning' ? 'back' : 'slow'} className={HERO} label={`${paid} of 12 months of rent saved`}>
        {() => <p className="absolute left-(--side) top-[23%] text-amount">₹14,000</p>}
      </Lights>
      <div className="mt-4 flex flex-wrap gap-4">
        <button className="btn2" onClick={() => go('Soft morning', Math.min(12, paid + 1))}>One more rent</button>
        <button className="btn2" onClick={() => go('Ember', 0)}>Late</button>
        <button className="btn2" onClick={() => go('Morning', 12)}>It came back</button>
        <button className="btn2" onClick={() => go('Soft morning', 10)}>Again</button>
      </div>
    </>
  )
}

const Title = ({ children }) => <h2 className="mt-10 mb-4">{children}</h2>

export default function Parts() {
  return (
    <Page title="Parts" className="mx-auto w-full max-w-360 p-14 max-[760px]:px-5.5">
      <h1>Light on glass: colours, type and parts</h1>
      <Title>Colour on white</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-5">
        {COLOURS.map(([name, token, value]) => <div key={name}><div className="h-18 rounded-btn shadow-[inset_0_0_0_1px_rgb(18_22_29/.08)]" style={{ background: `var(${token})` }} /><p className="mt-2 text-menu"><b>{name}</b><br /><span className="text-note text-soft">{value}</span></p></div>)}
      </div>
      <Title>Skies. Each PG keeps one, and it never says anything about the PG</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
        {SKIES.map(([sky, name, panes]) => <div key={sky}><Lights sky={sky} panes={panes} label={name} className="h-29.5 rounded-btn" /><p className="mt-2 text-menu">{name}</p></div>)}
      </div>
      <Title>The five kinds of glass</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
        {GLASS.map(([name, about, panes]) => <div key={name}><Lights sky="Dusk" panes={panes} label={name} className="h-47.5 rounded-btn" /><p className="mt-2 text-menu"><b>{name}</b><br /><span className="text-note text-soft">{about}</span></p></div>)}
      </div>
      <Title>Cards</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-6">
        {CARDS.map(([name, panes], i) => <div key={name}><Lights sky={PG_SKIES[i % 6]} panes={panes} label={name} className="h-59 rounded-pic" /><p className="mt-3 text-menu">{name}</p></div>)}
      </div>
      <Title>First screens. Touch a pane, or use the arrow keys</Title>
      <div className="grid gap-6">
        <TouchedHero />
        <Lights size="hero" sky="Plum" panes={panesOf(record(3, 2, 1, 0, [0.6]))} place={FIND} className={HERO} label="5 of 6 got all of it back" />
        <Lights size="hero" sky="Dusk" panes={null} place={FIND} className={HERO} label="No records yet" />
        <DepositHero />
        {['Night', 'Dawn', 'Teal', 'Slate'].map((sky) => <Lights key={sky} size="hero" sky={sky} panes={TWELVE} place={PG} className={HERO} label={sky}>{(place) => <><p className="absolute left-(--side) top-[27%] w-[33%] text-answer">9 of 12 got all of it back</p><Counts panes={TWELVE} place={place} /></>}</Lights>)}
      </div>
      <Title>Type: Host Grotesk</Title>
      {TYPE.map(([about, role, words]) => <p key={role} className="flex flex-wrap items-baseline gap-x-7 py-2"><span className="w-62.5 text-note text-soft">{about}</span><span className={role}>{words}</span></p>)}
    </Page>
  )
}
