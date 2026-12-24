import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../components/Button.jsx'
import { Days } from '../components/Days.jsx'
import { Choices, ErrorSummary, Field } from '../components/Field.jsx'
import { Icon } from '../components/Icon.jsx'
import { Lights } from '../components/Lights.jsx'
import { Shapes } from '../components/Loading.jsx'
import { Money } from '../components/Money.jsx'
import { Page } from '../components/Page.jsx'
import { Problem } from '../components/Problem.jsx'
import { Progress } from '../components/Progress.jsx'
import { Row } from '../components/Row.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { State } from '../components/State.jsx'
import { toast } from '../components/Toast.jsx'
import { todayInIndia } from '../lib/days.js'
import { groupsOf, panesOf } from '../lib/light.js'
import { PG_SKIES, SKIES as SKY, blend } from '../lib/skies.js'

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

const HERO = 'parts-hero -mx-(--side) h-225 max-[760px]:h-211'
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
        <button className="btn2 short" onClick={() => go('Soft morning', Math.min(12, paid + 1))}>One more rent</button>
        <button className="btn2 short" onClick={() => go('Ember', 0)}>Late</button>
        <button className="btn2 short" onClick={() => go('Morning', 12)}>It came back</button>
        <button className="btn2 short" onClick={() => go('Soft morning', 10)}>Again</button>
      </div>
    </>
  )
}

const Title = ({ children }) => <h2 className="mt-10 mb-4 text-part">{children}</h2>
const Small = ({ children }) => <p className="mb-2 text-note text-soft">{children}</p>
const LONG = 'Test PG with a very long name near the main gate 1'

const FOCUS = { outline: '3px solid var(--ink)', outlineOffset: 3 }
const WORDS = [['en', 'Save December’s rent', 'Paid by'], ['hi', 'दिसंबर का किराया सेव करें', 'कैसे दिया'], ['pa', 'ਦਸੰਬਰ ਦਾ ਕਿਰਾਇਆ ਸੇਵ ਕਰੋ', 'ਕਿਵੇਂ ਦਿੱਤਾ']]

function Buttons() {
  const [busy, setBusy] = useState(false)
  const work = () => { setBusy(true); setTimeout(() => setBusy(false), 2500) }
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn w-auto!">Main</button>
        <button className="btn w-auto!" style={{ background: 'var(--act-2)', transform: 'scale(.98)' }}>Pressed</button>
        <button className="btn w-auto!" style={FOCUS}>Keyboard focus</button>
        <button className="btn2 w-auto!">Quiet</button>
        <div className="on-sky in-water flex flex-wrap gap-3 rounded-pic p-4" style={{ background: blend(SKY.Dusk.above[1][1], '#000000', 0.1) }}>
          <button className="btn w-auto!">Main on a sky</button><button className="btn2 w-auto!">Quiet on a sky</button>
        </div>
        <button className="lnk ml-2">Link</button>
      </div>
      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] items-start gap-6">
        <div><Small>Working. Its words and its width stay</Small><div className="flex flex-wrap items-center gap-4"><Button className="btn w-auto!" busy>Save</Button><Button className="btn2 w-auto!" busy>Quiet</Button><Button className="lnk" busy>Delete</Button></div></div>
        <div><Small>Press it</Small><Button className="btn w-auto!" busy={busy} onClick={work}>Save December’s rent</Button></div>
        <div><Small>Not yet, with the reason beside it</Small><div className="flex flex-wrap items-center gap-3"><Button className="btn w-auto!" notYet="First choose the day.">Not yet</Button></div></div>
        <div><Small>For good, in a warning</Small><button className="btn danger w-auto!">Delete everything</button></div>
        <div><Small>In a row</Small><button className="btn2 short">Open</button></div>
        <div><Small>Picked</Small><button className="btn2 w-auto!" aria-pressed>Added to compare</button></div>
        {WORDS.map(([lang, text]) => <div key={lang}><Small>{lang === 'en' ? 'As wide as its place' : lang === 'hi' ? 'Hindi' : 'Punjabi'}</Small><button className="btn w-full" lang={lang}>{text}</button></div>)}
        <div className="max-w-75"><Small>Very long words</Small><button className="btn w-full wrap-anywhere">{`I’m moving into ${LONG}`}</button></div>
      </div>
    </>
  )
}

function Inputs() {
  const [amount, setAmount] = useState('140000')
  const [deposit, setDeposit] = useState('125000')
  const [day, setDay] = useState(todayInIndia())
  const [way, setWay] = useState('upi')
  const [kinds, setKinds] = useState(['meals', 'wifi'])
  const [ticked, setTicked] = useState(true)
  const text = (value) => ({ defaultValue: value })
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] items-start gap-6">
        <Field label="Rest" placeholder="Any PG" />
        <Field label="Typing" {...text('Test PG')} style={{ outline: '2px solid var(--ink)', outlineOffset: -2 }} />
        <Field label="Error" as={Money} value={amount} onChange={(e) => setAmount(e.target.value)} error={amount === '140000' ? 'That is 20 months of rent. Is it ₹14,000?' : undefined} />
        <Choices label="Choices" options={[['upi', 'UPI'], ['bank', 'Bank'], ['cash', 'Cash']]} value={way} onChange={setWay} />
        <Field label="With a hint" hint="12 digits on a UPI screenshot" {...text('612345678901')} />
        <Field label="Choose from a list" as="select" options={[['a', 'Law Gate'], ['b', 'Green Valley']]} />
        <Field label="Cannot be changed now" disabled {...text('Test PG 2')} />
        <div><p className="fl">Search</p><span className="pre"><Icon name="search" /><input className="in" type="search" aria-label="PG name" placeholder="Any PG" /></span></div>
        <Field label="A long answer" as="textarea" hint="A checker reads it first." {...text(`${LONG}. The room was clean, and dinner repeats every three days.`)} />
        <Field label="Very long words" {...text(LONG)} />
        <Choices label="Several" several options={[['meals', 'Meals'], ['wifi', 'Wi-Fi'], ['laundry', 'Laundry']]} value={kinds} onChange={setKinds} hint="Choose all that are in the rent." />
        <Choices label="Nothing chosen" options={[['yes', 'Yes'], ['no', 'No']]} value={null} onChange={() => {}} error="Choose one of them." />
      </div>
      <div className="mt-8 grid max-w-160 gap-7">
        <Field label="The one question of a step" as={Money} size="question" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
        <Field label="A day" as={Days} max={todayInIndia()} value={day} onChange={(e) => setDay(e.target.value)} />
        {WORDS.slice(1).map(([lang, save, how]) => <div key={lang} lang={lang}><Field label={how} {...text(save)} /></div>)}
      </div>
      <div className="mt-6 flex flex-wrap gap-x-7">
        <label className="tick"><input className="ck" type="checkbox" checked={ticked} onChange={() => setTicked(!ticked)} /><span>Chosen</span></label>
        <label className="tick"><input className="ck" type="checkbox" /><span>Not chosen</span></label>
        <label className="tick"><input className="ck" type="checkbox" style={FOCUS} /><span>Keyboard focus</span></label>
        <label className="tick"><input className="ck" type="checkbox" disabled /><span>Cannot be changed now</span></label>
        <label className="tick"><input className="ck" type="radio" name="r" defaultChecked /><span>One of two</span></label>
        <label className="tick"><input className="ck" type="radio" name="r" /><span>The other</span></label>
      </div>
      <div className="mt-6 max-w-160"><ErrorSummary title="Check these parts" errors={{ x: 'Type the rent as a number, such as 7000.' }} /></div>
    </>
  )
}

function Sheets() {
  const [open, setOpen] = useState(null)
  const [amount, setAmount] = useState('7850')
  const [day, setDay] = useState(todayInIndia())
  const [way, setWay] = useState('upi')
  const [more, setMore] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => setOpen(null)
  const save = () => { setBusy(true); setTimeout(() => { setBusy(false); close(); toast('December is saved', () => Promise.resolve()) }, 900) }
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <button className="btn2 w-auto!" onClick={() => setOpen('rent')}>Open a sheet</button>
        <button className="btn2 w-auto!" onClick={() => setOpen('long')}>Open a long sheet</button>
        <button className="btn2 w-auto!" onClick={() => toast('Rent saved', () => Promise.resolve())}>Rent saved</button>
        <button className="btn2 w-auto!" onClick={() => toast(`Your review of ${LONG} is deleted`, () => Promise.reject())}>Undo that fails</button>
      </div>
      <Sheet title="December’s rent" open={open === 'rent'} onClose={close}>
        <div className="mt-4"><Money size="huge" aria-label="December rent in rupees" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <p className="text-soft">Same as November. Tap to change it</p>
        <div className="mt-5 grid gap-5">
          <Field label="When?" as={Days} max={todayInIndia()} value={day} onChange={(e) => setDay(e.target.value)} />
          <Choices label="How?" options={[['upi', 'UPI'], ['bank', 'Bank'], ['cash', 'Cash']]} value={way} onChange={setWay} />
        </div>
        <div className="sheet-end"><Button busy={busy} onClick={save}>Save</Button></div>
      </Sheet>
      <Sheet title={`Why are you declining ${LONG}?`} open={open === 'long'} onClose={close} wide>
        <div className="mt-5 grid gap-5">{Array.from({ length: 9 }, (_, i) => <Field key={i} label={`Part ${i + 1}`} value={i ? '' : more} onChange={(e) => !i && setMore(e.target.value)} />)}</div>
        <div className="sheet-end"><button className="btn" onClick={close}>Save</button></div>
      </Sheet>
    </>
  )
}

function Steps() {
  const [step, setStep] = useState(2)
  return <div className="flex flex-wrap items-center gap-6"><Progress step={step} of={5}>Step {step} of 5, about {6 - step} minutes left</Progress><button className="btn2 short" onClick={() => setStep((step % 5) + 1)}>Next step</button></div>
}

const ICONS = ['back', 'next', 'down', 'close', 'check', 'search']

// The frame of a page that starts with a sky: /parts?sky=Dusk
const OnSky = ({ sky }) => (
  <Page title="A page that starts with a sky" className="">
    <Lights size="hero" first sky={sky} panes={TWELVE} place={PG} className="h-svh min-h-160" label="9 of 12 students got all of it back">
      {(place) => <><h1 className="absolute left-(--side) top-[27%] w-[33%] max-w-120 text-answer max-[760px]:top-[16%] max-[760px]:w-87.5">9 of 12 got all of it back</h1><Counts panes={TWELVE} place={place} /></>}
    </Lights>
    <div className="w page"><h2>The white page</h2><p className="lead mt-3">The phone bar turns white when it comes up.</p><div className="h-150" /></div>
  </Page>
)

export default function Parts() {
  const [params] = useSearchParams()
  if (params.has('sky')) return <OnSky sky={params.get('sky') || 'Dusk'} />
  return (
    <Page title="Parts" className="mx-auto w-full max-w-360 px-(--side) pt-7 pb-14">
      <h1>Light on glass: colours, type and parts</h1>
      <Title>Colour on white</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-5">
        {COLOURS.map(([name, token, value]) => <div key={name}><div className="h-18 rounded-btn shadow-[inset_0_0_0_1px_rgb(18_22_29/.08)]" style={{ background: `var(${token})` }} /><p className="mt-2 text-menu"><b>{name}</b><br /><span className="text-note text-soft">{value}</span></p></div>)}
      </div>
      <Title>Skies. Each PG keeps one, and it never says anything about the PG</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-4">
        {SKIES.map(([sky, name, panes]) => <div key={sky}><Lights sky={sky} panes={panes} label={name} className="h-29.5 rounded-btn" /><p className="mt-2 text-menu">{name}</p></div>)}
      </div>
      <Title>The five kinds of glass</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
        {GLASS.map(([name, about, panes]) => <div key={name}><Lights sky="Dusk" panes={panes} label={name} className="h-47.5 rounded-btn" /><p className="mt-2 text-menu"><b>{name}</b><br /><span className="text-note text-soft">{about}</span></p></div>)}
      </div>
      <Title>Type: Host Grotesk</Title>
      {TYPE.map(([about, role, words]) => <p key={role} className="flex flex-wrap items-baseline gap-x-7 py-2"><span className="w-62.5 text-note text-soft">{about}</span><span className={role}>{words}</span></p>)}
      <Title>Buttons</Title>
      <Buttons />
      <Title>Inputs and choices</Title>
      <Inputs />
      <Title>Sheet, and the message with Undo</Title>
      <Sheets />
      <div className="mt-6 flex"><div className="toast"><p>Rent saved</p><button type="button">Undo</button></div></div>
      <Title>Icons, always beside a word except back and close</Title>
      <div className="flex flex-wrap gap-8">{ICONS.map((name) => <p key={name} className="flex items-center gap-2"><Icon name={name} />{name}</p>)}</div>
      <Title>Progress, rows, side box and notice</Title>
      <Steps />
      <div className="two mt-8">
        <div>
          <p className="note mb-4"><b>No internet.</b> You see the list from 10:42 today. What you save is sent later.</p>
          <ul>
            <Row to="/parts" title="Nothing came back" text="Test PG 8, sent by a student 2 days ago" end="1 of 2" />
            <Row to="/parts" title={LONG} text="Boys, Law Gate" />
            <Row to="/parts" title="Room photos" />
            <li className="file"><div><h3>Rent agreement</h3><p className="s">PDF, added 24 December 2026</p></div><button className="btn2">Open</button></li>
          </ul>
        </div>
        <aside className="side">
          <h3>Before you pay</h3>
          <ul className="mt-2">{['Get the refund date in writing', 'Pay by UPI or bank, not cash', 'Take photos of the room on day one'].map((x) => <li key={x} className="flex gap-3 py-1.5"><Icon name="check" className="mt-0.5 text-act" />{x}</li>)}</ul>
          <button className="btn mt-5 w-full">I’m moving in here</button>
          <p className="s mt-3 text-center">Free. We help you save proof</p>
        </aside>
      </div>
      <Title>Nothing found, a fault, no internet, and loading</Title>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] items-start gap-8">
        <State title="No PG fits all three" text="At ₹7,000 there are 3. In both areas there are 2."><button className="btn w-full">Show up to ₹7,000</button><button className="btn2 w-full">Search in both areas</button></State>
        <Problem title="We could not load the PGs" text="Your filters are kept." error={{ status: 500 }} retry={() => {}} />
        <Problem error={{ status: 0 }} retry={() => {}} />
        <div><Shapes><b className="sk h-67.5 rounded-pic" /><b className="sk mt-6 h-7 w-48" /><b className="sk w-72 max-w-full" /><b className="sk w-56" /></Shapes></div>
        <State small title="Nothing is waiting" text="New requests appear here by themselves." />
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
    </Page>
  )
}
