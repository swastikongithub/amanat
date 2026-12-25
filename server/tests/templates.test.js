import { beforeAll, describe, expect, it } from 'vitest'
import { Case } from '../src/models/Case.js'
import { Template } from '../src/models/Template.js'
import { ORIGIN, addPg, post, signIn, testApp, useDb } from './helpers.js'

useDb()

let clock = Date.parse('2027-05-31T06:00:00Z')
let app, admin, student, stay
const put = (agent, path, body) => agent.put(`/api/${path}`).set('Origin', ORIGIN).send(body)
const message = async (type, language = 'en') => (await student.get(`/api/stays/${stay}/messages/${type}?language=${language}`))
beforeAll(async () => {
  app = testApp({ now: () => clock });
  [admin, student] = await Promise.all([signIn(app, 'admin', { staff: true }), signIn(app, 'student1')])
  stay = (await post(student, '/api/stays', { building: (await addPg({ name: 'Test PG Words' })).id, movedIn: '2026-08-04' })).body.id
  await student.patch(`/api/stays/${stay}`).set('Origin', ORIGIN).send({ deposit: 1400000, finished: true })
  await put(student, `stays/${stay}/moved-out`, { on: '2027-05-31' })
})

describe('messages', () => {
  it('that no lawyer approved cannot be used, however they are asked for', async () => {
    const text = 'Test request for {{owed}} from {{pg}}, due {{due}}.'
    expect((await put(admin, 'staff/templates/first_request/en', { text })).status).toBe(200)
    const res = await message('first_request')
    expect(res.body).toMatchObject({ status: 'awaiting_review', languages: [], facts: { pg: 'Test PG Words', owed: '₹14,000', due: '30 June 2027' } })
    expect(res.text).not.toContain('Test request')
    // Sending it is refused too. Words of their own are always fine.
    expect((await post(student, `/api/stays/${stay}/messages/first_request/sent`, { language: 'en', own: false })).status).toBe(409)
    expect(await Case.findOne({ stay }).then((c) => c.sent.length)).toBe(0)
    expect((await post(student, `/api/stays/${stay}/messages/first_request/sent`, { language: 'en', own: true })).status).toBe(200)
    expect(await Case.findOne({ stay }).lean()).toMatchObject({ sent: [{ type: 'first_request', on: '2027-05-31', own: true }] })
  })

  it('can be used once approved, with the facts filled in, and are saved as they were sent', async () => {
    expect((await post(admin, '/api/staff/templates/first_request/en/approve', { version: 1, approvedBy: '' })).status).toBe(400)
    expect((await post(admin, '/api/staff/templates/first_request/en/approve', { version: 1, approvedBy: 'Test Lawyer' })).status).toBe(200)
    expect((await message('first_request')).body).toMatchObject({ status: 'approved', text: 'Test request for ₹14,000 from Test PG Words, due 30 June 2027.' })
    // The page offers a choice of languages only when there is one.
    expect((await message('first_request', 'pa')).body).toMatchObject({ status: 'awaiting_review', languages: ['en'] })
    await post(student, `/api/stays/${stay}/messages/first_request/sent`, { language: 'en', own: false })
    expect((await Case.findOne({ stay }).lean()).sent.at(-1)).toMatchObject({ text: 'Test request for ₹14,000 from Test PG Words, due 30 June 2027.', version: 1 })
  })

  it('go back to review when the words change, while the old approved version stays in use', async () => {
    await put(admin, 'staff/templates/first_request/en', { text: 'Changed words for {{pg}}.' })
    expect((await message('first_request')).body.text).toContain('Test request')
    const { templates } = (await admin.get('/api/staff/templates')).body
    expect(templates.find((x) => x.type === 'first_request' && x.language === 'en')).toMatchObject({ status: 'with_lawyer', version: 2, usedVersion: 1, text: 'Changed words for {{pg}}.' })
    expect(templates.find((x) => x.type === 'final' && x.language === 'pa')).toMatchObject({ status: 'not_written' })
    expect(templates).toHaveLength(12)
    // Only the version that the lawyer read can be approved.
    expect((await post(admin, '/api/staff/templates/first_request/en/approve', { version: 3, approvedBy: 'Test Lawyer' })).status).toBe(404)
    expect(await Template.countDocuments()).toBe(2)
  })

  it('are written in each language, and never mixed up', async () => {
    await put(admin, 'staff/templates/first_request/hi', { text: 'परीक्षण {{pg}}, {{due}}' })
    expect((await message('first_request', 'hi')).body.status).toBe('awaiting_review')
    await post(admin, '/api/staff/templates/first_request/hi/approve', { version: 1, approvedBy: 'Test Lawyer' })
    expect((await message('first_request', 'hi')).body.text).toBe('परीक्षण Test PG Words, 30 जून 2027')
  })

  it('refuse a place that does not exist', async () => {
    const res = await put(admin, 'staff/templates/demand/en', { text: 'Pay {{penalty}} now' })
    expect([res.status, res.body.error]).toEqual([400, { code: 'unknown_places', places: ['penalty'] }])
  })

  it('ask only for what is still missing, once a part came back', async () => {
    const { body } = await post(student, `/api/stays/${stay}/refunds`, { amount: 700000, on: '2027-05-31' })
    expect(body).toEqual({ ok: true })
    expect((await message('first_request')).body).toMatchObject({ facts: { deposit: '₹14,000', owed: '₹7,000' }, text: 'Test request for ₹7,000 from Test PG Words, due 30 June 2027.' })
    await put(student, `stays/${stay}/cuts`, { cuts: [{ reason: 'Test cleaning', amount: 50000, response: 'accepted' }, { reason: 'Test paint', amount: 100000, response: 'refused' }] })
    expect((await message('first_request')).body.facts.owed).toBe('₹6,500')
    // What was sent before stays as it was sent.
    await post(student, `/api/stays/${stay}/messages/first_request/sent`, { language: 'en', own: false })
    expect((await Case.findOne({ stay }).lean()).sent.slice(-2).map((m) => m.text)).toEqual(['Test request for ₹14,000 from Test PG Words, due 30 June 2027.', 'Test request for ₹6,500 from Test PG Words, due 30 June 2027.'])
  })

  it('open in the right order', async () => {
    expect((await message('demand')).status).toBe(409)
    clock = Date.parse('2027-07-01T06:00:00Z')
    expect((await message('demand')).body).toMatchObject({ status: 'awaiting_review', facts: { reply_by: '8 July 2027' } })
    expect((await message('final')).status).toBe(409)
    await post(student, `/api/stays/${stay}/messages/demand/sent`, { language: 'en', own: true })
    clock = Date.parse('2027-07-08T06:00:00Z')
    expect((await message('final')).status).toBe(409)
    clock = Date.parse('2027-07-09T06:00:00Z')
    expect((await message('final')).body.status).toBe('awaiting_review')
  })
})
