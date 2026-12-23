import sharp from 'sharp'
import { FONT_FAMILY, makePdf } from './pdf.js'
import { inr, showDate, showMonth, words } from './words.js'

const safe = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const w = (key, values) => safe(words(`caseFile.${key}`, values))

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font:400 11pt/17pt ${FONT_FAMILY};color:#10161D}
h1{font-size:22pt;line-height:26pt;font-weight:500}h2{margin-top:22pt;font-size:13pt;line-height:18pt;font-weight:600;break-after:avoid}
table{width:100%;margin-top:6pt;border-collapse:collapse}td,th{padding:6pt 12pt 6pt 0;border-top:.75pt solid #DDE3F0;text-align:left;vertical-align:top;font-weight:400}
td:last-child{padding-right:0}tr{break-inside:avoid}.when{width:32%}.sum td:last-child{text-align:right;font-weight:600}
.pair{display:flex;gap:12pt;margin-top:10pt;break-inside:avoid}figure{min-width:0}.pair figure{flex:0 0 calc(50% - 6pt)}img{display:block;width:100%;max-height:210mm;object-fit:contain;object-position:left top}figcaption,.note{color:#4C5672;font-size:9.5pt;line-height:14pt}
.file{margin-top:0;break-before:page}.quote{margin-top:6pt;padding:8pt 10pt;background:#F1F6FC;white-space:pre-wrap}.note{margin-top:26pt}`

const title = (c) => ({ refunded_full: 'back', refunded_part: 'part', moved_out: 'waiting', active: 'held', notice_given: 'held' }[c.result ?? c.state] ?? 'notBack')

function timeline(stay, c, today) {
  const how = stay.depositHow ? words(`start.ways.${stay.depositHow}`) : null
  const lines = [
    [stay.movedIn, how ? w('movedInBy', { how }) : w('movedIn')],
    c.noticeOn && [c.noticeOn, w('notice')],
    c.movedOutOn && [c.movedOutOn, w('movedOut')],
    c.dueOn && c.dueOn <= today && [c.dueOn, w('due')],
    ...c.sent.filter((m) => m.type !== 'notice').map((m) => [m.on, w(`sent.${m.type}`)]),
    ...c.refunds.map((r) => [r.on, w('came', { amount: inr(r.amount) })]),
  ].filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]))
  return `<h2>${w('timeline')}</h2><table>${lines.map(([on, text]) => `<tr><td class="when">${showDate(on)}</td><td>${text}</td></tr>`).join('')}</table>`
}

// The page as HTML. Every word from a person goes through safe().
export function buildCaseFile({ student, stay, today, include, pictures }) {
  const c = stay.case
  const picture = (file, caption) => file && pictures.get(String(file.id)) && `<figure><img src="${pictures.get(String(file.id))}" alt=""><figcaption>${caption}</figcaption></figure>`
  const accepted = c.cuts.filter((x) => x.response === 'accepted').reduce((sum, x) => sum + x.amount, 0)
  const parts = [
    `<h1>${w(`title.${title(c)}`)}</h1><p>${safe(stay.pg.name)}, ${safe(stay.pg.area)}. ${w('prepared', { name: student.name, date: showDate(today) })}</p>`,
    `<table class="sum">${[
      [w('deposit', { date: showDate(stay.movedIn) }), inr(stay.deposit)],
      ...(c.movedOutOn ? [[w('accepted'), inr(accepted)], [w('returned'), inr(c.returned)], [w('owed'), inr(Math.max(0, c.owed - c.returned))]] : []),
    ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`,
  ]
  if (include.includes('timeline')) {
    parts.push(timeline(stay, c, today))
    if (c.cuts.length) parts.push(`<h2>${w('cuts')}</h2><table>${c.cuts.map((x) => `<tr><td>${safe(x.reason)}</td><td>${inr(x.amount)}</td><td>${w(`cut.${x.response ?? 'open'}`)}</td></tr>`).join('')}</table>`)
    const texts = c.sent.filter((m) => m.text)
    if (texts.length) parts.push(`<h2>${w('messages')}</h2>${texts.map((m) => `<p class="quote" lang="${m.language}">${showDate(m.on)}. ${safe(m.text)}</p>`).join('')}`)
  }
  if (include.includes('rent') && stay.payments.length) {
    const total = stay.payments.reduce((sum, p) => sum + p.total, 0)
    parts.push(`<h2>${w('rent')}</h2><p>${w(stay.payments.length === 1 ? 'months_one' : 'months_other', { count: stay.payments.length, amount: inr(total) })}</p>`)
    parts.push(`<table>${[...stay.payments].reverse().map((p) => `<tr><td class="when">${showMonth(p.month)}</td><td>${inr(p.total)}</td><td>${safe(p.transactionId ?? '')}</td></tr>`).join('')}</table>`)
  }
  if (include.includes('photos')) {
    const photos = stay.files.filter((f) => f.type === 'room_photo')
    const pairs = [...new Set(photos.map((f) => f.area))].map((area) => {
      // Files come newest first. A photo from the last day or later is the second one of the pair.
      const all = photos.filter((f) => f.area === area)
      const after = all.find((f) => f.lastDay)
      const before = all.findLast((f) => !f.lastDay)
      const note = c.checks.find((x) => x.area === area)?.note
      const name = safe(words(`rooms.${area}.name`))
      const shots = [picture(before, `${name}, ${w('firstDay')}`), picture(after, `${name}, ${w('lastDay')}`)].filter(Boolean)
      return shots.length || note ? `<div class="pair">${shots.join('')}</div>${note ? `<p>${name}: ${safe(note)}</p>` : ''}` : ''
    })
    if (pairs.some(Boolean)) parts.push(`<h2>${w('photos')}</h2>${pairs.join('')}`)
  }
  parts.push(`<p class="note">${w('foot')}</p>`)
  const papers = stay.files.filter((f) => f.type !== 'room_photo' && (include.includes('rent') || f.type !== 'rent_payment'))
  parts.push(...papers.map((f) => picture(f, safe(words(`proof.types.${f.type}`)))).filter(Boolean).map((p) => `<div class="file">${p}</div>`))
  const pdfs = papers.filter((f) => f.kind === 'pdf').length
  if (pdfs) parts.push(`<p class="note">${w('pdfs')}</p>`)
  return parts.join('\n')
}

export async function caseFile({ files, student, stay, evidence, today, include }) {
  const wanted = evidence.filter((e) => e.copyKey && (e.type === 'room_photo' ? include.includes('photos') : include.includes('rent') || e.type !== 'rent_payment'))
  const pictures = new Map()
  // One after another: many big photos at once would need a lot of memory.
  for (const e of wanted) {
    const small = await sharp(await files.get(e.copyKey)).resize(1100, 1400, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer()
    pictures.set(String(e._id), `data:image/jpeg;base64,${small.toString('base64')}`)
  }
  return makePdf({ title: w('file'), css: CSS, body: buildCaseFile({ student, stay, today, include, pictures }) })
}
