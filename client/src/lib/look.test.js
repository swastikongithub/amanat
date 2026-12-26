import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// CRAFT.md, section 7: the parts that look the same on every website cannot come back. Each one has something of ours in its place, see section 3 there.
// Whoever needs an exception adds a line below, with its reason. An exception that nothing needs any more fails too.
const ALLOWED = [
  ['tick box', 'components/Field.jsx', "'checkbox'", 'Choices: a real input lies unseen under each pane, for the keyboard and screen readers'],
  ['slider', 'components/Lights.jsx', 'type="range"', 'Going through the lights with the arrow keys. It is never seen, the pane of light shows the place'],
  ['slider', 'components/Horizon.jsx', 'type="range"', 'Going through the row of PGs with the arrow keys. It is never seen'],
  ['slider', 'components/Timeline.jsx', 'type="range"', 'The timeline of My deposit, for dragging and the arrow keys. It is never seen, the line and its marks lie under it'],
  ['gradient', 'styles/app.css', '.light', 'The small light, one of the four materials. Its warm and cool are the colours of the large ones'],
  ['gradient', 'styles/app.css', '.drift', 'The slow sky ends softly above the horizon: a mask, not a colour'],
  ['shadow', 'styles/app.css', '.panes .one', 'The pane of light that is touched: this is Lights'],
]

const SRC = fileURLToPath(new URL('..', import.meta.url))
const read = (pattern) => globSync(pattern, { cwd: SRC }).map((file) => [file.replaceAll('\\', '/'), readFileSync(SRC + file, 'utf8')])

// Every declaration of a stylesheet with everything it stands in: { where: '@layer components .btn', name: 'color', value: 'white' }.
// Written here, because a text search cannot tell a rule for high contrast from any other, and mixes up what stands on one line.
function declarations(css) {
  const found = [], around = []
  let text = '', inside = 0, quote = ''
  const end = () => {
    const [, name, value] = text.trim().match(/^([\w-]+)\s*:\s*([^]+)$/) ?? []
    if (name) found.push({ where: around.join(' '), name, value: value.trim() })
    else if (/^@apply\s/.test(text.trim())) found.push({ where: around.join(' '), name: '@apply', value: text.trim().slice(7) })
    text = ''
  }
  for (const letter of css.replace(/\/\*[^]*?\*\//g, '')) {
    if (quote) { text += letter; if (letter === quote) quote = '' } else if (letter === '"' || letter === "'") { quote = letter; text += letter } else if (inside && letter !== ')') {
      if (letter === '(') inside++
      text += letter
    } else if (letter === '(' || letter === ')') { inside += letter === '(' ? 1 : -1; text += letter } else if (letter === '{') { around.push(text.trim()); text = '' } else if (letter === '}') { end(); around.pop() } else if (letter === ';') end()
    else text += letter
  }
  return found
}

// Commas inside brackets belong to one layer: rgb(1, 2, 3).
const layers = (value) => value.split(/,(?![^(]*\))/)
const blurred = (value) => layers(value).some((layer) => {
  const [, , blur] = layer.replace(/[\w-]+\([^)]*\)|#[\da-f]+|\b(inset|currentcolor|white|black|transparent)\b/gi, ' ').trim().split(/\s+/)
  return blur !== undefined && parseFloat(blur) !== 0
})
const unseen = (value) => /^(0|none|inherit)$|transparent/.test(value)

// css: what may not be in a declaration. jsx: what may not be in the code of a page. `where` is what it stands in, `full` the value with every token looked up.
const RULES = {
  underline: { css: (d) => /underline/.test(d.value) && d.name !== 'text-underline-offset', jsx: /underline/i },
  ring: {
    css: (d) => (/^outline(-color)?$/.test(d.name) && !unseen(d.value)) || (d.name === 'outline-offset' && parseFloat(d.value) > 0),
    jsx: /outline(Offset|Color|Width|Style)?:(?! *['"]?(0|none)\b)|[\s"'`:](ring|outline)-(?!none|hidden)/,
  },
  'tick box': { css: (d) => d.name === 'accent-color', jsx: /checkbox/ },
  slider: { css: () => false, jsx: /type=["']range["']/ },
  'round shape': { css: (d) => /radius$/.test(d.name) && /\b(50%|9{3,}px)|infinity/.test(d.full), jsx: /rounded-full|borderRadius: *['"](50%|9{3,}px)/ },
  shadow: { css: (d) => (/^(box|text)-shadow$/.test(d.name) && blurred(d.full)) || /drop-shadow/.test(d.full), jsx: /[\s"'`:](drop-)?shadow-(?!none|\[inset)|(box|text)Shadow:/ },
  'glass blur': { css: (d) => /backdrop-filter$/.test(d.name), jsx: /backdrop-|backdropFilter/ },
  dashes: { css: (d) => /\b(dashed|dotted)\b/.test(d.value), jsx: /\b(border|outline)-(dashed|dotted)|['"](dashed|dotted)/ },
  capitals: { css: (d) => /\buppercase\b/.test(d.value), jsx: /\buppercase\b/ },
  'moves everything': { css: (d) => /^transition(-property)?$/.test(d.name) && layers(d.value).some((one) => /\ball\b(?!ow)/.test(one) || /^\s*[\d.]+m?s/.test(one)), jsx: /transition-all|transition: *['"]all/ },
  gradient: { css: (d) => /gradient\(/.test(d.full) && !/^--(sky|warm|cool|light)/.test(d.name), jsx: /-gradient\(|bg-(gradient|linear|radial)-/ },
  // Swastik, 26 December 2026: "i dont like this yellow hover effect at all". Warm light is for money, for what works, and for the Tab key.
  'warm under the mouse': { css: (d) => (/:hover|:active/.test(d.where) || d.name === '--touch') && /#FFF9EE|#FFE6BE|#FFC987/i.test(d.full), jsx: /(hover|active):[\w-]*warm/ },
  // A mouse or a finger never brings the look of the keyboard. Only an input shows where someone writes, and a place that code moves to shows nothing.
  'focus by mouse': { css: (d) => /:focus(?![-\w])/.test(d.where) && !/\.in\b|\binput\b|textarea/.test(d.where) && !(d.name === 'outline' && unseen(d.value)), jsx: /[\s"'`]focus:/ },
}

const sheets = read('**/*.css')
const pages = read('**/*.jsx').map(([file, code]) => [file, code.replace(/\/\*[^]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')])

// What a token stands for, also when it stands for another one.
const tokens = new Map(sheets.flatMap(([, css]) => declarations(css)).filter((d) => d.name.startsWith('--')).map((d) => [d.name, d.value]))
const lookUp = (value, deep = 4) => (deep ? value.replace(/var\((--[\w-]+)[^()]*\)/g, (all, name) => (tokens.has(name) ? lookUp(tokens.get(name), deep - 1) : all)) : value)

// Windows high contrast takes our colours away, so there lines have to be drawn.
const inStyles = (css) => declarations(css).filter((d) => !/forced-colors/.test(d.where)).flatMap((d) => Object.entries(RULES)
  .filter(([, rule]) => rule.css({ ...d, full: lookUp(d.value) })).map(([name]) => ({ name, text: `${d.where} { ${d.name}: ${d.value} }` })))
const inPage = (code) => code.split('\n').flatMap((line) => Object.entries(RULES).filter(([, rule]) => rule.jsx.test(line)).map(([name]) => ({ name, text: line.trim() })))

const all = [...sheets.flatMap(([file, css]) => inStyles(css).map((one) => ({ file, ...one }))), ...pages.flatMap(([file, code]) => inPage(code).map((one) => ({ file, ...one })))]
const covers = ([name, file, words]) => (one) => one.name === name && one.file === file && one.text.includes(words)

describe('nothing generic', () => {
  it.each(Object.keys(RULES))('no %s', (name) => {
    const left = all.filter((one) => one.name === name && !ALLOWED.some((line) => covers(line)(one)))
    expect(left.map(({ file, text }) => `${file}: ${text.slice(0, 160)}`)).toEqual([])
  })

  it('has no exception that nothing needs any more', () => {
    expect(ALLOWED.filter((line) => !all.some(covers(line)))).toEqual([])
  })
})

describe('the test itself', () => {
  it('reads every stylesheet and every page', () => {
    expect(sheets.length).toBeGreaterThan(1)
    expect(pages.length).toBeGreaterThan(50)
  })

  it.each([
    ['underline', 'a:hover{text-decoration:underline}', '<a className="hover:underline">'],
    ['ring', '.b:focus-visible{outline:3px solid var(--ink)}', '<b style={{ outline: \'3px solid\' }}>'],
    ['ring', '.b{outline:4px solid transparent;outline-offset:3px}', '<b className="ring-2">'],
    ['tick box', 'input{accent-color:blue}', '<input type="checkbox" />'],
    ['round shape', '.b{border-radius:50%}', '<i className="rounded-full" />'],
    ['round shape', '@media (min-width:1px){.b{border-top-left-radius:999px}}', '<i style={{ borderRadius: \'50%\' }} />'],
    ['shadow', '.b{box-shadow:0 0 0 1px rgb(0 0 0/.1),0 12px 34px rgb(18, 22, 29, .12)}', '<b className="shadow-lg">'],
    ['glass blur', '.b{-webkit-backdrop-filter:blur(8px)}', '<b className="backdrop-blur">'],
    ['dashes', '.b{border:1px dashed red}', '<b className="border-dashed">'],
    ['capitals', '.b{text-transform:uppercase}', '<b className="uppercase">'],
    ['moves everything', '.b{transition:all .2s}', '<b className="transition-all">'],
    ['moves everything', '.b{transition:.2s ease}', '<b style={{ transition: \'all 1s\' }}>'],
    ['gradient', '.b{background:linear-gradient(red,blue)}', '<b className="bg-gradient-to-r">'],
    ['warm under the mouse', '.b:hover{background:var(--warm-2)}', '<b className="hover:bg-warm-2">'],
    ['focus by mouse', '.b:focus{color:red}', '<b className="focus:bg-ink">'],
  ])('finds %s', (name, css, jsx) => {
    expect(inStyles(css).map((one) => one.name)).toContain(name)
    expect(inPage(jsx).map((one) => one.name)).toContain(name)
  })

  it('finds a slider', () => { expect(inPage('<input type="range" />').map((one) => one.name)).toEqual(['slider']) })

  it('leaves alone what CRAFT.md asks for', () => {
    const fine = `:focus-visible{outline:4px solid transparent;outline-offset:0}.btn:focus-visible{background:var(--ink);box-shadow:0 0 0 4px var(--ink)}
      .pane{box-shadow:inset 0 0 0 1px rgb(255 255 255/.2),inset 0 1px 0 rgb(255 255 255/.28);transition:color .2s,transform .2s;border-radius:12px}
      .in:focus{background:var(--warm-1)}main:focus{outline:0}@media (forced-colors:active){.btn:focus-visible{outline:3px solid}}
      .x{background:url("data:image/svg+xml;a,%3Cpath d='M1 1;2'/%3E")}`
    expect(inStyles(fine)).toEqual([])
    expect(inPage('<Pane arrow="next" className="mt-4 outline-none">See all 12 deposits</Pane>')).toEqual([])
  })
})
