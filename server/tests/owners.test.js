import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { Activity } from '../src/models/Activity.js'
import { Case } from '../src/models/Case.js'
import { Job } from '../src/models/Job.js'
import { OwnerClaim } from '../src/models/OwnerClaim.js'
import { OwnerFile } from '../src/models/OwnerFile.js'
import { Stay } from '../src/models/Stay.js'
import { User } from '../src/models/User.js'
import { ownerRoutes } from '../src/routes/owner.js'
import { purge } from '../src/services/files.js'
import { ORIGIN, PNG, addPg, memoryStore, post, signIn, testApp, uploadFile, useDb } from './helpers.js'
import { addRecord } from '../scripts/records.js'

useDb()

let clock = Date.parse('2027-08-01T06:00:00Z')
const files = memoryStore()
let app, admin, one, two, count = 0
beforeAll(async () => {
  app = testApp({ env: { PUBLIC_RATINGS: 'true' }, now: () => clock, files });
  [admin, one, two] = await Promise.all([signIn(app, 'admin', { staff: true }), signIn(app, 'reviewer', { staff: true }), signIn(app, 'reviewer2', { staff: true })])
})
const send = (agent, method, path, body) => agent[method](path).set('Origin', ORIGIN).send(body)

const claim = async (agent, pg, body) => post(agent, '/api/owner/claims', { building: pg.id, name: 'Test Owner', role: 'owner', ...body })
const call = (id, body) => send(admin, 'post', `/api/staff/claims/${id}/call`, { number: '+91 90000 00001', source: 'Board at the gate', ...body })
async function newOwner(pg) {
  const agent = await signIn(app, `owner${++count}`)
  const { id } = (await claim(agent, pg)).body
  const { code } = (await call(id)).body
  expect((await post(agent, `/api/owner/claims/${id}/code`, { code })).status).toBe(200)
  return { agent, id }
}
// A proven case that the owner was told about.
async function newCase(pg, { state = 'owner_notified', returned = 0 } = {}) {
  const student = await signIn(app, `student${600 + ++count}`)
  const stay = (await post(student, '/api/stays', { building: pg.id, movedIn: '2026-08-04', room: 'Room 12' })).body.id
  const mine = (method, path, body) => send(student, method, `/api/stays/${stay}${path}`, body)
  await mine('patch', '', { deposit: 1400000, depositHow: 'upi', refundDays: 30, finished: true })
  const file = (await uploadFile(student, stay, PNG, { type: 'agreement' })).body.file.id
  await mine('put', '/moved-out', { on: '2027-05-31' })
  if (returned) await mine('post', '/refunds', { amount: returned, on: '2027-06-20' })
  await mine('post', '/case', { true: true })
  await Stay.updateOne({ _id: stay }, { verification: { status: 'proven', route: 'B' } })
  await Case.updateOne({ stay }, { state, notifiedOn: '2027-08-01', replyBy: '2027-08-08', ...(state === 'counted' && { points: 0, countedAt: new Date(clock) }) })
  return { student, stay, file, mine, id: (await Case.findOne({ stay })).id }
}
const receipt = async (agent, id, body = PNG) => agent.post(`/api/owner/cases/${id}/file`).set('Origin', ORIGIN).type('application/octet-stream').send(body)
const check = (agent, method, path, body) => send(agent, method, `/api/staff/check/${path}`, body)
const free = (agent, id) => check(agent, 'post', `cases/${id}/declare`, { free: true })

describe('before we have called the PG', () => {
  it('an owner can do nothing but claim', async () => {
    const pg = await addPg({ name: 'Test PG O1' })
    const owner = await signIn(app, `owner${++count}`)
    const c = await newCase(pg)
    const claimed = (await claim(owner, pg)).body.id
    const ids = { claim: claimed, case: c.id, stay: c.stay, file: c.file, review: c.id, pg: pg.id }
    const routes = ownerRoutes({ env: {}, limits: { claims: {}, uploads: {} } }).stack.filter((l) => l.route).flatMap(({ route }) => Object.keys(route.methods).map((m) => [m, route.path]))
    expect(routes.length).toBeGreaterThan(8)
    for (const [method, path] of routes) {
      const address = `/api/owner${path.replace(/:(\w+)/g, (_, k) => ids[k])}`
      expect([method, path, (await send(request(app), method, address, method === 'get' ? undefined : {})).status]).toEqual([method, path, 401])
      if (path.startsWith('/claims')) continue
      const res = await send(owner, method, address, method === 'get' ? undefined : {})
      expect([method, path, res.status, res.body.error.code]).toEqual([method, path, 403, 'not_verified'])
    }
    expect((await owner.get('/api/me')).body.owner).toBe(false)
  })

  it('the code comes from our call, works once, for one day, with 5 tries', async () => {
    const pg = await addPg({ name: 'Test PG O2' })
    const owner = await signIn(app, `owner${++count}`)
    const { id } = (await claim(owner, pg)).body
    const enter = (code) => post(owner, `/api/owner/claims/${id}/code`, { code })
    expect((await enter('123456')).body.error.code).toBe('wrong_state')
    expect((await call(id, { source: '' })).status).toBe(400)
    const { code } = (await call(id)).body
    expect(code).toMatch(/^\d{6}$/)
    const wrong = code === '000000' ? '000001' : '000000'
    expect((await enter(wrong)).body.error).toEqual({ code: 'wrong_code', left: 4 })
    // Never in the clear: not in the database, and not in any later answer to staff.
    expect(JSON.stringify(await OwnerClaim.findById(id).lean())).not.toContain(code)
    expect((await admin.get(`/api/staff/claims/${id}`)).text).not.toContain(code)
    // Many tries at once do not get past the limit.
    const tries = await Promise.all(Array.from({ length: 12 }, () => enter(wrong)))
    expect(tries.filter((r) => r.body.error.code === 'wrong_code')).toHaveLength(4)
    expect((await enter(code)).body.error.code).toBe('code_over')
    const second = (await call(id)).body.code
    clock += RULES.ownerCodeMs + 1000
    expect((await enter(second)).body.error.code).toBe('code_over')
    clock -= RULES.ownerCodeMs + 1000
    expect((await enter(second)).status).toBe(200)
    expect((await enter(second)).status).toBe(409)
    expect(await OwnerClaim.findById(id)).toMatchObject({ status: 'verified', call: { number: '+91 90000 00001', source: 'Board at the gate', by: expect.anything(), at: expect.any(Date) } })
  })

  it('only an admin can call, and nobody claims a PG that they live in', async () => {
    const pg = await addPg({ name: 'Test PG O3' })
    const owner = await signIn(app, `owner${++count}`)
    const { id } = (await claim(owner, pg)).body
    expect((await send(one, 'post', `/api/staff/claims/${id}/call`, { number: '+919000000001', source: 'x' })).status).toBe(403)
    expect((await claim(owner, pg)).body.error.code).toBe('already_claimed')
    const tenant = await signIn(app, `student${600 + ++count}`)
    await post(tenant, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })
    expect((await claim(tenant, pg)).body.error.code).toBe('lived_here')
    const { agent } = await newOwner(pg)
    expect((await post(agent, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })).body.error.code).toBe('you_run_it')
  })

  it('nobody is both the owner and a tenant of one PG, whichever comes first', async () => {
    const [pg, other] = [await addPg({ name: 'Test PG Both' }), await addPg({ name: 'Test PG Both, other' })]
    const agent = await signIn(app, `owner${++count}`)
    const { id } = (await claim(agent, pg)).body
    const live = (building = pg) => post(agent, '/api/stays', { building: building.id, movedIn: '2026-08-04' })
    // While the claim waits for our call, and while we wait for the code.
    expect((await live()).body.error?.code).toBe('you_run_it')
    const { code } = (await call(id)).body
    expect((await live()).body.error?.code).toBe('you_run_it')
    // A record of another PG cannot be moved here either.
    const stay = (await live(other)).body.id
    expect((await send(agent, 'patch', `/api/stays/${stay}`, { building: pg.id })).body.error?.code).toBe('you_run_it')
    // A record that was already there stops the code, without using up a try.
    await Stay.updateOne({ _id: stay }, { building: pg._id })
    const enter = () => post(agent, `/api/owner/claims/${id}/code`, { code })
    expect((await enter()).body.error?.code).toBe('lived_here')
    expect(await OwnerClaim.findById(id)).toMatchObject({ status: 'called', code: { tries: 0 } })
    expect((await agent.get('/api/owner')).status).toBe(403)
    // Without the record, the same code still works.
    expect((await send(agent, 'delete', `/api/stays/${stay}`, { sure: true })).status).toBe(200)
    expect((await enter()).status).toBe(200)
    expect((await live()).body.error?.code).toBe('you_run_it')
    // Nobody loses their own PG for good: a claim that we refused or ended is no claim any more.
    await send(admin, 'post', `/api/staff/claims/${id}/close`, { reason: 'The PG changed hands.' })
    expect((await live()).status).toBe(201)
  })

  it('an admin can end it again, and then nothing opens any more', async () => {
    const pg = await addPg({ name: 'Test PG O4' })
    const { agent, id } = await newOwner(pg)
    expect((await agent.get('/api/owner')).status).toBe(200)
    await send(admin, 'post', `/api/staff/claims/${id}/close`, { reason: 'The PG changed hands.' })
    expect((await agent.get('/api/owner')).status).toBe(403)
  })
})

describe('what an owner sees', () => {
  it('is only their own PGs', async () => {
    const [a, b] = [await addPg({ name: 'Test PG O5' }), await addPg({ name: 'Test PG O6' })]
    const { agent } = await newOwner(a)
    const c = await newCase(b)
    for (const [method, path, body] of [['get', `cases/${c.id}`], ['post', `cases/${c.id}/reply`, { kind: 'not_here' }], ['get', `cases/${c.id}/files/${c.file}/link`], ['post', `stays/${c.stay}/answer`, { lived: true }], ['post', `pgs/${b.id}/says`, { text: 'Words about another PG.' }]]) {
      expect([path, (await send(agent, method, `/api/owner/${path}`, body)).status]).toEqual([path, 404])
    }
    expect((await receipt(agent, c.id)).status).toBe(404)
    expect((await agent.get('/api/owner')).text).not.toContain(c.id)
  })

  it('is months, amounts and the due date: no name, no room, no file, no exact day', async () => {
    const pg = await addPg({ name: 'Test PG O7' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg)
    const me = await User.findOne({ email: `student${600 + count}@example.test` })
    const one_ = await agent.get(`/api/owner/cases/${c.id}`)
    expect(one_.body.case).toMatchObject({ from: '2026-08', to: '2027-05', deposit: 1400000, owed: 1400000, returned: 0, dueOn: '2027-06-30', replyBy: '2027-08-08', files: [] })
    for (const text of [one_.text, (await agent.get('/api/owner')).text]) {
      for (const secret of [me.id, me.email, me.name, c.stay, c.file, 'Room 12', '2026-08-04', '2027-05-31']) expect(text).not.toContain(secret)
    }
  })

  it('does not include a case that nobody told them about yet', async () => {
    const pg = await addPg({ name: 'Test PG O8' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg, { state: 'submitted' })
    expect((await agent.get(`/api/owner/cases/${c.id}`)).status).toBe(404)
  })

  it('includes a file only after a checker chose it and the student agreed, and the student sees each look', async () => {
    const pg = await addPg({ name: 'Test PG O9' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg)
    const link = () => agent.get(`/api/owner/cases/${c.id}/files/${c.file}/link`)
    expect((await link()).status).toBe(404)
    await free(one, c.id)
    expect((await check(one, 'post', `cases/${c.id}/share`, { files: [c.file] })).status).toBe(200)
    expect((await link()).status).toBe(404)
    expect((await agent.get(`/api/owner/cases/${c.id}`)).body.case.files).toEqual([])
    expect((await c.student.get(`/api/stays/${c.stay}`)).body.stay.case.shared).toEqual([{ file: c.file, type: 'agreement' }])
    await c.mine('put', `/shared/${c.file}`, { agreed: true })
    const { url } = (await link()).body
    expect((await agent.get(url)).status).toBe(200)
    // The link is for this owner alone.
    expect((await (await signIn(app, 'student1')).get(url)).status).toBe(404)
    expect((await c.student.get('/api/me/looks')).body.looks).toMatchObject([{ role: 'owner', file: 'agreement', reason: 'owner' }])
    await c.mine('put', `/shared/${c.file}`, { agreed: false })
    expect((await link()).status).toBe(404)
  })

  it('never says who wrote a review, and one checked reply appears under it', async () => {
    const pg = await addPg({ name: 'Test PG O10' })
    const { agent } = await newOwner(pg)
    const { student, stay, review } = await addRecord({ building: pg._id, review: {} })
    const home = await agent.get('/api/owner')
    expect(home.body.pgs[0].reviews).toEqual([{ id: review.id, average: 4, text: review.text }])
    for (const secret of [student.id, stay.id, student.name, student.email, stay.room]) expect(home.text).not.toContain(secret)
    const reply = (text) => post(agent, `/api/owner/reviews/${review.id}/reply`, { text })
    expect((await reply('We repaired the Wi-Fi in June.')).status).toBe(201)
    expect((await reply('A second reply is one too many.')).body.error.code).toBe('one_reply')
    const shown = async () => (await request(app).get(`/api/pgs/${pg.id}`)).body.pg.reviews.list[0].reply
    expect(await shown()).toBeUndefined()
    const { items } = (await one.get('/api/staff/check')).body
    const { id } = items.find((i) => i.kind === 'words' && i.pg === pg.name)
    await check(one, 'post', `words/${id}/declare`, { free: true })
    await check(one, 'post', `words/${id}/decide`, { decision: 'passed', reason: 'It names nobody.' })
    expect(await shown()).toBe('We repaired the Wi-Fi in June.')
  })
})

describe('answering a case', () => {
  it('sends it to a checker, with a receipt that only staff can open', async () => {
    const pg = await addPg({ name: 'Test PG O11' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg)
    const answer = (body) => post(agent, `/api/owner/cases/${c.id}/reply`, body)
    expect((await answer({ kind: 'returned', amount: 1400000, on: '2027-07-20' })).status).toBe(400)
    expect((await receipt(agent, c.id, Buffer.from('MZ not a picture'))).status).toBe(415)
    const file = (await receipt(agent, c.id)).body.id
    expect((await answer({ kind: 'returned', amount: 1400000, on: '2030-01-01', file })).status).toBe(400)
    expect((await answer({ kind: 'returned', amount: 1400000, on: '2027-07-20', file })).status).toBe(200)
    expect((await Case.findById(c.id)).state).toBe('in_review')
    await free(one, c.id)
    const { url } = (await check(one, 'get', `cases/${c.id}/owner-files/${file}/link`)).body
    expect((await one.get(url)).status).toBe(200)
    expect((await agent.get(url)).status).toBe(404)
    // The student reads the answer, and that there is a receipt, but not the receipt.
    const seen = await c.student.get(`/api/stays/${c.stay}`)
    expect(seen.body.stay.case.replies).toMatchObject([{ kind: 'returned', amount: 1400000, on: '2027-07-20', file: true }])
    expect(seen.text).not.toContain(file)
  })

  it('forgets a receipt that was never sent, after a day', async () => {
    const pg = await addPg({ name: 'Test PG O21' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg)
    const [sent, left] = [(await receipt(agent, c.id)).body.id, (await receipt(agent, c.id)).body.id]
    await post(agent, `/api/owner/cases/${c.id}/reply`, { kind: 'returned', amount: 1400000, on: '2027-07-20', file: sent })
    await purge({ files, now: () => clock + RULES.undoMs + 1000 })
    expect([!!await OwnerFile.findById(sent), await OwnerFile.findById(left)]).toEqual([true, null])
  })

  it('"I will return it now" keeps the seven days running', async () => {
    const pg = await addPg({ name: 'Test PG O12' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg)
    await post(agent, `/api/owner/cases/${c.id}/reply`, { kind: 'will_pay' })
    expect((await Case.findById(c.id)).state).toBe('owner_notified')
  })

  it('an appeal needs new proof, and the case counts until someone decides again', async () => {
    const pg = await addPg({ name: 'Test PG O13' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg, { state: 'counted' })
    const appeal = (body) => post(agent, `/api/owner/cases/${c.id}/reply`, body)
    expect((await appeal({ kind: 'kept', text: 'Two walls needed paint.' })).body.error.code).toBe('file_missing')
    const file = (await receipt(agent, c.id)).body.id
    expect((await appeal({ kind: 'kept', text: 'Two walls needed paint.', file })).status).toBe(200)
    expect((await appeal({ kind: 'kept', text: 'And another thing here.', file })).status).toBe(409)
    expect((await Case.findById(c.id)).state).toBe('counted')
    expect((await one.get('/api/staff/check')).body.items.find((i) => i.id === c.id)).toMatchObject({ what: 'appeal' })
    const decide = async (agent_, decision) => { await free(agent_, c.id); return (await check(agent_, 'post', `cases/${c.id}/decide`, { decision, reason: 'Both sides have proof.' })).body }
    expect(await decide(one, 'disputed')).toEqual({ state: 'counted', waitingFor: 1 })
    expect(await decide(two, 'disputed')).toEqual({ state: 'disputed' })
  })

  it('an appeal that changes nothing keeps the day on which the case began to count', async () => {
    const pg = await addPg({ name: 'Test PG O14' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg, { state: 'counted', returned: 1400000 })
    const before = (await Case.findById(c.id)).countedAt
    const file = (await receipt(agent, c.id)).body.id
    await post(agent, `/api/owner/cases/${c.id}/reply`, { kind: 'not_here', file })
    clock += 60_000
    await free(one, c.id)
    expect((await check(one, 'post', `cases/${c.id}/decide`, { decision: 'counted', reason: 'The receipt is for someone else.' })).body).toEqual({ state: 'counted' })
    const after = await Case.findById(c.id)
    expect([after.countedAt, after.appealAt]).toEqual([before, undefined])
  })

  it('a refund after that opens the case again and gives it better points', async () => {
    const pg = await addPg({ name: 'Test PG O15' })
    const c = await newCase(pg, { state: 'counted' })
    await c.mine('post', '/refunds', { amount: 1400000, on: '2027-08-01' })
    expect(await Case.findById(c.id)).toMatchObject({ state: 'submitted', replies: [], votes: [] })
    await Case.updateOne({ _id: c.id }, { state: 'in_review' })
    await free(one, c.id)
    await check(one, 'post', `cases/${c.id}/decide`, { decision: 'counted', reason: 'It came back late.' })
    expect(await Case.findById(c.id)).toMatchObject({ state: 'counted', points: 70 })
  })

  it('waits in the account of the owner. Nothing is sent to an owner by itself: that is not in version 1', async () => {
    const pg = await addPg({ name: 'Test PG O16' })
    const { agent } = await newOwner(pg)
    const c = await newCase(pg, { state: 'submitted' })
    await free(admin, c.id)
    await check(admin, 'post', `cases/${c.id}/notify`, { how: 'phone', reached: true, note: 'Spoke to the owner' })
    expect((await agent.get('/api/owner')).body.pgs[0].cases).toMatchObject([{ id: c.id, state: 'owner_notified' }])
    expect(await Job.countDocuments({})).toBe(0)
  })
})

describe('confirming a stay', () => {
  it('works only when the student asked, only for a verified owner, and never for themselves', async () => {
    const pg = await addPg({ name: 'Test PG O17' })
    const student = await signIn(app, `student${600 + ++count}`)
    const stay = (await post(student, '/api/stays', { building: pg.id, movedIn: '2027-01-04', room: '12' })).body.id
    const ask = () => send(student, 'post', `/api/stays/${stay}/ask-owner`)
    expect((await ask()).body.error.code).toBe('no_owner')
    const { agent } = await newOwner(pg)
    const answer = (lived) => post(agent, `/api/owner/stays/${stay}/answer`, { lived })
    expect((await answer(true)).status).toBe(404)
    expect((await ask()).status).toBe(200)
    expect((await ask()).status).toBe(409)
    // The student may not answer their own question, whatever they send.
    expect((await post(student, `/api/owner/stays/${stay}/answer`, { lived: true })).status).toBe(403)
    expect((await agent.get('/api/owner')).body.pgs[0].stays).toEqual([{ id: stay, room: '12', movedIn: '2027-01-04' }])
    expect((await answer(true)).status).toBe(200)
    expect((await Stay.findById(stay)).verification).toMatchObject({ status: 'proven', route: 'A' })
    expect((await answer(false)).status).toBe(404)
  })

  it('a "no" proves nothing and refuses nothing', async () => {
    const pg = await addPg({ name: 'Test PG O18' })
    const { agent } = await newOwner(pg)
    const student = await signIn(app, `student${600 + ++count}`)
    const stay = (await post(student, '/api/stays', { building: pg.id, movedIn: '2027-01-04' })).body.id
    await send(student, 'post', `/api/stays/${stay}/ask-owner`)
    await post(agent, `/api/owner/stays/${stay}/answer`, { lived: false })
    expect((await Stay.findById(stay)).verification.status).toBe('none')
    expect((await student.get(`/api/stays/${stay}`)).body.stay.owner).toMatchObject({ here: true, answer: 'no' })
  })
})

it('someone who runs a PG cannot check it', async () => {
  const pg = await addPg({ name: 'Test PG O19' })
  const c = await newCase(pg)
  await free(two, c.id)
  expect((await check(two, 'get', `cases/${c.id}`)).status).toBe(200)
  const user = await User.findOne({ email: 'reviewer2@example.test' })
  await OwnerClaim.create({ user: user._id, building: pg._id, name: 'Test', role: 'manager', sentAt: new Date(clock) })
  expect((await check(two, 'get', `cases/${c.id}`)).body.error.code).toBe('conflict')
})

it('deleting an owner account removes the claim and the receipts, and keeps the answer', async () => {
  const pg = await addPg({ name: 'Test PG O20' })
  const { agent } = await newOwner(pg)
  const c = await newCase(pg)
  const file = (await receipt(agent, c.id)).body.id
  await post(agent, `/api/owner/cases/${c.id}/reply`, { kind: 'kept', text: 'Two walls needed paint.', file })
  const { key } = await OwnerFile.findById(file)
  expect((await send(agent, 'delete', '/api/me', { sure: true })).status).toBe(200)
  expect([await OwnerFile.findById(file), await OwnerClaim.countDocuments({ building: pg._id }), files.keys().includes(key)]).toEqual([null, 0, false])
  const [reply] = (await Case.findById(c.id)).replies
  expect([reply.text, reply.by, reply.file]).toEqual(['Two walls needed paint.', undefined, undefined])
  expect(await Activity.countDocuments({ action: 'called_owner' })).toBeGreaterThan(0)
})
