import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildCaseFile } from '../src/services/caseFile.js'
import { ORIGIN, PNG, addPg, memoryStore, post, signIn, testApp, uploadFile, useDb } from './helpers.js'

useDb()

const HINDI = 'दीवार पर नमी पहले से थी'
const PUNJABI = 'ਕੰਧ ਉੱਤੇ ਸਿੱਲ੍ਹ ਪਹਿਲਾਂ ਤੋਂ ਸੀ'
const files = memoryStore()
let student, stay
beforeAll(async () => {
  const app = testApp({ files, now: () => Date.parse('2027-07-03T06:00:00Z') })
  student = await signIn(app, 'student1')
  stay = (await post(student, '/api/stays', { building: (await addPg({ name: 'Test PG <b>File</b>' })).id, movedIn: '2026-08-04' })).body.id
  const call = (method, path, body) => student[method](`/api/stays/${stay}${path}`).set('Origin', ORIGIN).send(body)
  await call('patch', '', { deposit: 1400000, rent: 700000, depositHow: 'upi', finished: true })
  await uploadFile(student, stay, PNG, { type: 'room_photo', area: 'wall' })
  await uploadFile(student, stay, PNG, { type: 'agreement' })
  await call('put', '/rent/2026-08', { rent: 700000, method: 'upi' })
  await call('put', '/checks/wall', { changed: true, note: HINDI })
  await call('put', '/moved-out', { on: '2027-05-31', cuts: [{ reason: PUNJABI, amount: 300000, response: 'refused' }] })
}, 30_000)

describe('the case file', () => {
  it('is a PDF with the facts, and shows Hindi and Punjabi with their own letters', async () => {
    const res = await student.get(`/api/stays/${stay}/case-file`).buffer(true).parse((r, done) => { const parts = []; r.on('data', (d) => parts.push(d)); r.on('end', () => done(null, Buffer.concat(parts))) })
    expect(res.status).toBe(200)
    expect(res.headers).toMatchObject({ 'content-type': 'application/pdf', 'cache-control': 'private, no-store' })
    const pdf = await getDocument({ data: new Uint8Array(res.body), verbosity: 0 }).promise
    let text = ''
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      text += (await page.getTextContent()).items.map((x) => x.str).join(' ')
    }
    // The rupee sign comes from a second font file, so the reader sees it as a piece of its own.
    text = text.replace(/₹\s+/g, '₹')
    expect(text).toContain('Test PG <b>File</b>')
    expect(text).toContain('₹14,000')
    expect(text).toMatch(/3 July 2027/)
    expect(text).toMatch(/[\u0900-\u097F]{2}/)
    expect(text).toMatch(/[\u0A00-\u0A7F]{2}/)
    // Fonts of our own, so that no letter turns into an empty box on another computer.
    const fonts = [...res.body.toString('latin1').matchAll(/\/FontName \/[A-Z]+\+([\w-]+)/g)].map((m) => m[1]).join()
    expect(fonts).toMatch(/Mukta-/)
    expect(fonts).toMatch(/MuktaMahee-/)
  }, 30_000)

  it('leaves out what the student leaves out', async () => {
    const facts = { student: { name: 'Test' }, stay: { movedIn: '2026-08-04', deposit: 1400000, payments: [], files: [], pg: { name: 'X', area: 'Law Gate' }, case: { state: 'refund_due', owed: 1400000, returned: 0, cuts: [], refunds: [], checks: [], sent: [] } }, today: '2027-07-03', pictures: new Map() }
    expect(buildCaseFile({ ...facts, include: ['timeline', 'rent', 'photos'] })).toContain('What happened')
    expect(buildCaseFile({ ...facts, include: [] })).not.toContain('What happened')
    // Sent for the record: the title still says what happened to the money.
    const sent = (result) => buildCaseFile({ ...facts, include: [], stay: { ...facts.stay, case: { ...facts.stay.case, state: 'submitted', result } } })
    expect(sent('refunded_full')).toContain('Deposit returned')
    expect(sent('not_refunded')).toContain('Deposit not returned')
  })

  it('opens for nobody else', async () => {
    const app = testApp({ files })
    expect((await request(app).get(`/api/stays/${stay}/case-file`)).status).toBe(401)
    expect((await (await signIn(app, 'student2')).get(`/api/stays/${stay}/case-file`)).status).toBe(404)
  })
})
