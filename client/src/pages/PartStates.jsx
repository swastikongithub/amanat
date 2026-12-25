import { useLayoutEffect, useRef } from 'react'
import { Button } from '../components/Button.jsx'
import { Choices, Field } from '../components/Field.jsx'
import { Icon } from '../components/Icon.jsx'
import { Light } from '../components/Light.jsx'
import { Lights } from '../components/Lights.jsx'
import { Money } from '../components/Money.jsx'
import { Night } from '../components/Night.jsx'
import { Pane } from '../components/Pane.jsx'
import { Row } from '../components/Row.jsx'
import { TwoAnswers } from '../components/TwoAnswers.jsx'
import { SKIES, cssSky, flatSky } from '../lib/skies.js'

// Development only, for /parts: every shared part in every state, on white and on a sky, side by side.
// A mouse, a finger and the Tab key are not here to press them, so each rule of the site that waits for one of them is copied once
// with a class instead. What stands here is therefore always what the site really does.
const WAITS = [[/:focus-visible/g, '.is-tab'], [/:focus-within/g, '.is-writing'], [/:focus(?![-\w])/g, '.is-writing'], [/:hover/g, '.is-touched'], [/:active/g, '.is-pressed']]
const HALFWAY = `
  .is-rising::before{transform:scaleY(.42)!important}
  .on-sky .is-rising{color:inherit!important}
  .is-filling>.lit{clip-path:inset(56% 0 0)!important}
  .is-gliding .half::after{transform:translateX(46%)!important}
  .is-gliding .half+.half::after{transform:translateX(-54%)!important}`

function copied(rules) {
  let text = ''
  for (const rule of rules) {
    const inner = rule.cssRules?.length ? copied(rule.cssRules) : ''
    if (rule instanceof CSSStyleRule) {
      const now = WAITS.reduce((selector, [wait, name]) => selector.replace(wait, name), rule.selectorText)
      if (now !== rule.selectorText) text += `${now}{${rule.style.cssText}}`
    } else if (!inner) continue
    else if (rule instanceof CSSLayerBlockRule) text += `@layer ${rule.name}{${inner}}`
    // Where there is no mouse, its states are shown all the same.
    else if (rule instanceof CSSMediaRule) text += rule.conditionText.includes('hover') ? inner : `@media ${rule.conditionText}{${inner}}`
  }
  return text
}

function useCopiedStates() {
  useLayoutEffect(() => {
    const style = document.createElement('style')
    style.textContent = [...document.styleSheets].map((sheet) => copied(sheet.cssRules)).join('') + HALFWAY
    document.head.append(style)
    return () => style.remove()
  }, [])
}

// One part in one state, with its name below. is: the classes. on: the element that gets them.
function As({ name, is, on = 'button, a, .in', wide, children }) {
  const box = useRef(null)
  useLayoutEffect(() => { if (is) box.current.querySelector(on).classList.add(...is.split(' ')) }, [is, on])
  return (
    <figure className={wide ? 'w-full' : 'min-w-0'}>
      <div ref={box} className="flex min-h-13.5 items-center" inert>{children}</div>
      <figcaption className="s mt-2">{name}</figcaption>
    </figure>
  )
}

const SKY = { '--on': 'white', background: cssSky(flatSky(SKIES.Dusk)) }
const Both = ({ title, children }) => (
  <section aria-label={`States: ${title}`} className="mt-8">
    <h3 className="mb-3 text-body font-semibold">{title}</h3>
    <div className="grid grid-cols-2 gap-6 max-[1040px]:grid-cols-1">
      <div className="flex min-w-0 flex-wrap content-start items-end gap-x-6 gap-y-5 py-7 max-[1040px]:py-0">{children}</div>
      <div className="on-sky flex min-w-0 flex-wrap content-start items-end gap-x-6 gap-y-5 rounded-pic p-7 max-[760px]:p-5" style={SKY}>{children}</div>
    </div>
  </section>
)

const none = () => {}
const WAY = { label: 'How?', quiet: true, onChange: none }
const BANK = [['bank', 'Bank']]
const MEALS = { label: 'What is in the rent?', quiet: true, several: true, options: [['meals', 'Meals']], onChange: none }
const REMIND = { label: 'Remind me about rent', quiet: true, options: [['5', 'On the 5th'], [null, 'Never']], onChange: none }
const main = (props, words = 'Save') => <Button className="btn w-auto!" {...props}>{words}</Button>
const quiet = (props, words = 'Finish later') => <Button className="btn2 w-auto!" {...props}>{words}</Button>
const all = <Pane arrow="next">See all 12 deposits</Pane>
const keep = <Pane quiet>What we keep</Pane>
const row = <ul className="flex-1"><Row to="/parts" title="Compare with another PG" text="Two or three, side by side" /></ul>
const input = (label, props) => <Field className="w-65" label={label} placeholder="Any PG" {...props} />
const money = (props) => <Field className="w-65" label="Refund that came back" as={Money} value="14000" onChange={none} {...props} />
const picture = <button className="picture rounded-pic"><Lights sky="Plum" className="h-30 w-45 rounded-pic" panes={null} /></button>
const saved = <div className="toast"><p>Rent saved</p><Pane>Undo</Pane></div>

export function PartStates() {
  useCopiedStates()
  return (
    <>
      <Both title="Main button">
        <As name="Rest">{main()}</As>
        <As name="Mouse over it" is="is-touched">{main()}</As>
        <As name="Pressed" is="is-touched is-pressed">{main()}</As>
        <As name="Reached with Tab" is="is-tab">{main()}</As>
        <As name="Works, halfway" is="is-filling">{main({ busy: true })}</As>
        <As name="Works">{main({ busy: true })}</As>
        <As name="Not yet, and why"><div className="flex items-center gap-3">{main({ notYet: 'First choose the day.' })}</div></As>
        <As name="For good"><button className="btn danger w-auto!">Delete everything</button></As>
      </Both>
      <Both title="Quiet button: a pane of button size">
        <As name="Rest">{quiet()}</As>
        <As name="Light rises" is="is-touched is-rising">{quiet()}</As>
        <As name="Touched" is="is-touched">{quiet()}</As>
        <As name="Pressed" is="is-touched is-pressed">{quiet()}</As>
        <As name="Reached with Tab" is="is-tab">{quiet()}</As>
        <As name="Chosen">{quiet({ 'aria-pressed': true }, 'I still live there')}</As>
        <As name="Works, halfway" is="is-filling">{quiet({ busy: true })}</As>
        <As name="Not yet, and why"><div className="flex items-center gap-3">{quiet({ notYet: 'First write a reason.' }, 'Decline')}</div></As>
      </Both>
      <Both title="Pane: everything small that can be pressed">
        <As name="Rest">{all}</As>
        <As name="Light rises" is="is-touched is-rising">{all}</As>
        <As name="Touched" is="is-touched">{all}</As>
        <As name="Pressed" is="is-touched is-pressed">{all}</As>
        <As name="Reached with Tab" is="is-tab">{all}</As>
        <As name="Opens nothing"><Pane>Compare</Pane></As>
        <As name="Chosen"><Pane aria-pressed>Added</Pane></As>
        <As name="Chosen, with Tab" is="is-tab"><Pane aria-pressed>Added</Pane></As>
        <As name="Not checked"><Pane tick aria-pressed={false}>Looks right</Pane></As>
        <As name="Checked"><Pane tick aria-pressed>Looks right</Pane></As>
        <As name="Works, halfway" is="is-filling"><Pane busy>Delete</Pane></As>
        <As name="Not yet, and why"><div className="flex items-center gap-3"><Pane notYet="First add a photo.">Send</Pane></div></As>
        <As name="Opens a list"><Pane arrow="down">English</Pane></As>
        <As name="You are here"><Pane current>Reviews</Pane></As>
        <As name="Another place"><Pane current={false}>Rules</Pane></As>
        <As name="Only a sign"><Pane className="square" aria-label="Next PG"><Icon name="next" /></Pane></As>
      </Both>
      <Both title="Words with an arrow, inside or under a sentence">
        <As name="Rest">{keep}</As>
        <As name="Touched: the arrow moves" is="is-touched">{keep}</As>
        <As name="Reached with Tab" is="is-tab">{keep}</As>
        <As name="The way back"><Pane quiet arrow="back">To check</Pane></As>
        <As name="The way back, with Tab" is="is-tab"><Pane quiet arrow="back">To check</Pane></As>
      </Both>
      <Both title="Choices">
        <As name="Rest"><Choices {...WAY} options={BANK} /></As>
        <As name="Light rises" is="is-touched is-rising" on=".chip"><Choices {...WAY} options={BANK} /></As>
        <As name="Touched" is="is-touched" on=".chip"><Choices {...WAY} options={BANK} /></As>
        <As name="Chosen"><Choices {...WAY} options={BANK} value="bank" /></As>
        <As name="With Tab" is="is-tab" on="input"><Choices {...WAY} options={BANK} value="bank" /></As>
        <As name="Fixed"><Choices {...WAY} options={BANK} disabled /></As>
        <As name="One of several"><Choices {...MEALS} value={[]} /></As>
        <As name="Chosen"><Choices {...MEALS} value={['meals']} /></As>
        <As name="With Tab" is="is-tab" on="input"><Choices {...MEALS} value={['meals']} /></As>
        <As name="Wrong"><Choices {...WAY} options={[['yes', 'Yes'], ['no', 'No']]} error="Choose one of them." /></As>
        <As wide name="Two equal answers"><Choices {...WAY} equal className="w-full max-w-90" options={[['yes', 'I still live there'], ['no', 'I have left']]} value="no" /></As>
      </Both>
      <Both title="Two answers">
        <As name="One"><TwoAnswers {...REMIND} value="5" /></As>
        <As name="It glides" is="is-gliding" on=".pair"><TwoAnswers {...REMIND} value={null} /></As>
        <As name="The other"><TwoAnswers {...REMIND} value={null} /></As>
        <As name="Nothing chosen"><TwoAnswers {...REMIND} /></As>
        <As name="Light rises" is="is-touched is-rising" on=".half:last-child"><TwoAnswers {...REMIND} value="5" /></As>
        <As name="Reached with Tab" is="is-tab" on="input"><TwoAnswers {...REMIND} value="5" /></As>
        <As name="Fixed"><TwoAnswers {...REMIND} value="5" disabled /></As>
        <As name="Wrong"><TwoAnswers {...REMIND} error="Choose one of them." /></As>
      </Both>
      <Both title="Input">
        <As name="Rest">{input('Name of the PG')}</As>
        <As name="Mouse over it" is="is-touched">{input('Name of the PG')}</As>
        <As name="Writing, also with Tab" is="is-writing">{input('Name of the PG', { defaultValue: 'Test PG' })}</As>
        <As name="Wrong">{input('Rent', { as: Money, value: '140000', onChange: none, error: 'That is 20 months of rent. Is it ₹14,000?' })}</As>
        <As name="Fixed">{input('Name of the PG', { defaultValue: 'Test PG 2', disabled: true })}</As>
        <As name="The amount that leads a sheet"><div className="w-65"><Money size="huge" aria-label="Rent" value="7850" onChange={none} /></div></As>
      </Both>
      <Night label="Inputs in a piece of the night" className="mt-6 flex flex-wrap items-end gap-6">
        <As name="In a piece of the night">{money({})}</As>
        <As name="Writing" is="is-writing">{money({})}</As>
        <As name="Wrong">{money({ error: 'That is more than you paid. Is it ₹14,000?' })}</As>
        <As name="Search"><span className="pre w-65"><Icon name="search" /><input className="in" type="search" aria-label="PG name" placeholder="Any PG" /></span></As>
      </Night>
      <Both title="Row">
        <As wide name="Rest">{row}</As>
        <As wide name="Light rises" is="is-touched is-rising">{row}</As>
        <As wide name="Touched" is="is-touched">{row}</As>
        <As wide name="Reached with Tab" is="is-tab">{row}</As>
      </Both>
      <Both title="Small light, always beside a word">
        <As name="Date: full, half, empty, late"><span className="flex gap-3"><Light /><Light fill={0.5} /><Light fill={0} /><Light kind="late" /></span></As>
        <As name="Score"><span className="flex items-center gap-2">{[1, 1, 1, 1, 0].map((fill, i) => <Light key={i} size="score" fill={fill} />)}<span className="ml-2">Good</span></span></As>
        <As name="Upload"><span className="flex items-center gap-3"><Light size="score" fill={0.4} />40%</span></As>
        <As name="Step 2 of 5"><span className="flex gap-1">{[1, 1, 0, 0, 0].map((fill, i) => <Light key={i} size="step" fill={fill} />)}</span></As>
        <As name="On time, late, in part, nothing"><span className="flex gap-3">{['onTime', 'late', 'part', 'none'].map((kind) => <Light key={kind} size="count" kind={kind} />)}</span></As>
      </Both>
      <Both title="Message, and a picture that opens something">
        <As name="After saving">{saved}</As>
        <As name="Undo, with Tab" is="is-tab">{saved}</As>
        <As name="Picture">{picture}</As>
        <As name="Picture, with Tab" is="is-tab">{picture}</As>
      </Both>
    </>
  )
}
