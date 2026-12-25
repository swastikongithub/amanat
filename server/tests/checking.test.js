import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { Activity } from '../src/models/Activity.js'
import { Case } from '../src/models/Case.js'
import { CaseEvent } from '../src/models/CaseEvent.js'
import { Stay } from '../src/models/Stay.js'
import { StudentReview } from '../src/models/StudentReview.js'
import { checkRoutes } from '../src/routes/check.js'
import { moveCases } from '../src/services/checking.js'
import { ORIGIN, PNG, addPg, post, signIn, testApp, uploadFile, useDb } from './helpers.js'

useDb()

let clock = Date.parse('2027-07-31T06:00:00Z')
let app, admin, one, two, count = 0
// A staff sign-in ends after 8 hours, so after a jump in time everyone signs in again.
async function day(date) {
  clock = Date.parse(`${date}T06:00:00Z`);
  [admin, one, two] = await Promise.all([signIn(app, 'admin', { staff: true }), signIn(app, 'reviewer', { staff: true }), signIn(app, 'reviewer2', { staff: true })])
  await moveCases({ now: () => clock })
}
beforeAll(async () => { app = testApp({ now: () => clock }); await day('2027-07-31') })

// A student with a record of 10 months, who left on 31 May 2027. `returned` came back on `on`.
async function newCase({ returned = 0, on = '2027-06-20', building, send = true, papers = true } = {}) {
  const name = `student${100 + ++count}`
  const student = await signIn(app, name)
  const pg = building ?? await addPg({ name: `Test PG C${count}`, phone: '+919000000001' })
  const stay = (await post(student, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })).body.id
  const call = (method, path, body) => student[method](`/api/stays/${stay}${path}`).set('Origin', ORIGIN).send(body)
  await call('patch', '', { deposit: 1400000, rent: 700000, depositHow: 'upi', refundDays: 30, finished: true })
  const file = papers ? (await uploadFile(student, stay, PNG, { type: 'agreement' })).body.file.id : null
  for (const month of ['2026-09', '2026-10']) {
    const shot = (await uploadFile(student, stay, Buffer.concat([PNG, Buffer.from(`${name}${month}`)]), { type: 'rent_payment' })).body.file.id
    await call('put', `/rent/${month}`, { rent: 700000, method: 'upi', payee: `pg${count}@upi`, transactionId: `TX${count}${month.replace('-', '')}`, file: shot })
  }
  await call('put', '/moved-out', { on: '2027-05-31' })
  if (returned) await call('post', '/refunds', { amount: returned, on })
  if (send) expect((await call('post', '/case', { true: true })).status).toBe(200)
  const { _id } = await Case.findOne({ stay })
  return { student, name, pg, stay, file, id: String(_id), call }
}
const at = (agent, method, path, body) => agent[method](`/api/staff/check/${path}`).set('Origin', ORIGIN).send(body)
const free = (agent, kind, id) => at(agent, 'post', `${kind}/${id}/declare`, { free: true })
async function prove({ stay }, agent = one) {
  await free(agent, 'stays', stay)
  const { body } = await at(agent, 'get', `stays/${stay}`)
  const paper = body.files.find((f) => f.type === 'agreement').id
  return at(agent, 'put', `stays/${stay}`, { decision: 'proven', papers: [paper], months: ['2026-09', '2026-10'], receipts: [], payees: [{ name: body.payments[0].payee, onDocument: true }], reason: '' })
}
const decide = (agent, id, decision, reason = 'The papers and payments match.') => at(agent, 'post', `cases/${id}/decide`, { decision, reason })
const notify = async (id, body) => { await free(admin, 'cases', id); return at(admin, 'post', `cases/${id}/notify`, { how: 'phone', reached: true, note: 'Spoke to the owner', ...body }) }
const state = async (id) => (await Case.findById(id)).state

describe('who may check', () => {
  it('no visitor and no student, on any address', async () => {
    const student = await signIn(app, 'student1')
    const routes = checkRoutes({}).stack.filter((l) => l.route).flatMap(({ route }) => Object.keys(route.methods).map((m) => [m, route.path.slice(1).replace(/:\w+/g, '0123456789abcdef01234567')]))
    expect(routes.length).toBeGreaterThan(6)
    for (const [method, path] of routes) {
      expect([method, path, (await at(request(app), method, path, {})).status]).toEqual([method, path, 401])
      expect([method, path, (await at(student, method, path, {})).status]).toEqual([method, path, 403])
    }
  })

  it('nobody opens a case before saying that they have no link to the PG', async () => {
    const c = await newCase()
    expect((await at(one, 'get', `cases/${c.id}`)).body.error).toEqual({ code: 'declare_first', pg: c.pg.name })
    expect((await at(one, 'get', `stays/${c.stay}`)).status).toBe(403)
    expect((await decide(one, c.id, 'counted')).status).toBe(403)
    await free(one, 'cases', c.id)
    expect((await at(one, 'get', `cases/${c.id}`)).status).toBe(200)
  })

  it('a checker with a link can never open it, and cannot take that back', async () => {
    const c = await newCase()
    await at(one, 'post', `cases/${c.id}/declare`, { free: false })
    expect((await at(one, 'get', `cases/${c.id}`)).body.error.code).toBe('conflict')
    expect((await free(one, 'cases', c.id)).status).toBe(403)
    expect((await at(one, 'get', `stays/${c.stay}`)).status).toBe(403)
    // The link is to the PG, so every other case of this PG is closed too.
    const other = await newCase({ building: c.pg })
    expect((await free(one, 'cases', other.id)).status).toBe(403)
    expect((await at(two, 'get', `cases/${other.id}`)).body.error.code).toBe('declare_first')
  })

  it('a checker who has a stay at the PG is stopped, whatever they say', async () => {
    const c = await newCase()
    const asStudent = await signIn(app, 'reviewer2')
    await post(asStudent, '/api/stays', { building: c.pg.id, movedIn: '2025-01-01' })
    expect((await free(two, 'cases', c.id)).body.error.code).toBe('conflict')
  })
})

describe('proving a stay', () => {
  it('needs a paper, two months and a known account, and only the rules decide', async () => {
    const c = await newCase({ returned: 1400000 })
    await free(one, 'stays', c.stay)
    const { body } = await at(one, 'get', `stays/${c.stay}`)
    expect(body).toMatchObject({ pg: c.pg.name, student: expect.stringContaining('Test Student'), movedIn: '2026-08-04' })
    const good = { decision: 'proven', papers: [c.file], months: ['2026-09', '2026-10'], receipts: [], payees: [{ name: body.payments[0].payee, onDocument: true }], reason: '' }
    for (const [change, missing] of [[{ papers: [] }, ['paper']], [{ months: ['2026-09'] }, ['months']], [{ payees: [] }, ['months']]]) {
      const res = await at(one, 'put', `stays/${c.stay}`, { ...good, ...change })
      expect([change, res.status, res.body.error]).toEqual([change, 409, { code: 'not_proven', missing }])
    }
    // A checker may accept an unknown account, but must write down why.
    expect((await at(one, 'put', `stays/${c.stay}`, { ...good, payees: [{ name: body.payments[0].payee, reason: ' ' }] })).status).toBe(409)
    expect((await at(one, 'put', `stays/${c.stay}`, good)).status).toBe(200)
    expect((await Stay.findById(c.stay)).verification).toMatchObject({ status: 'proven', route: 'B' })
  })

  it('tells the student why a proof was not enough', async () => {
    const c = await newCase()
    await free(one, 'stays', c.stay)
    expect((await at(one, 'put', `stays/${c.stay}`, { decision: 'refused', reason: '' })).status).toBe(400)
    await at(one, 'put', `stays/${c.stay}`, { decision: 'refused', reason: 'The agreement names another PG.' })
    const { stay } = (await c.student.get(`/api/stays/${c.stay}`)).body
    expect(stay.verification).toEqual({ status: 'refused', reason: 'The agreement names another PG.' })
    expect(await state(c.id)).toBe('submitted')
  })

  it('writes down every file that staff open, and shows it to the student', async () => {
    const c = await newCase()
    expect((await at(one, 'get', `stays/${c.stay}/files/${c.file}/link`)).status).toBe(403)
    await free(one, 'stays', c.stay)
    const { url } = (await at(one, 'get', `stays/${c.stay}/files/${c.file}/link`)).body
    expect((await one.get(url)).status).toBe(200)
    expect((await two.get(url)).status).toBe(404)
    expect((await c.student.get(url)).status).toBe(404)
    expect((await c.student.get('/api/me/looks')).body.looks).toMatchObject([{ file: 'agreement', role: 'reviewer', reason: 'stay' }])
    expect(await Activity.countDocuments({ action: 'opened_file' })).toBe(1)
  })

  it('flags a file that another account also used', async () => {
    const a = await newCase()
    const b = await newCase()
    await free(one, 'stays', b.stay)
    // Both used the same agreement picture.
    expect((await at(one, 'get', `stays/${b.stay}`)).body.flags.map((f) => f.kind)).toEqual(expect.arrayContaining(['same_file', 'shared_by_accounts']))
    expect(a.id).not.toBe(b.id)
  })
})

describe('a case, from sending to counting', () => {
  it('goes through proof, the owner, seven days and one checker', async () => {
    const c = await newCase({ returned: 1400000, on: '2027-07-05' })
    expect(await state(c.id)).toBe('submitted')
    // The evidence is checked before anyone talks to the owner.
    expect((await notify(c.id)).body.error.code).toBe('stay_not_proven')
    await prove(c)
    expect((await at(one, 'post', `cases/${c.id}/notify`, { how: 'phone', reached: true, note: 'x' })).status).toBe(403)
    expect((await notify(c.id)).status).toBe(200)
    expect(await state(c.id)).toBe('owner_notified')
    await free(one, 'cases', c.id)
    expect((await decide(one, c.id, 'counted')).body.error.code).toBe('too_early')
    // "Reply by 7 August": that whole day still belongs to the owner.
    await day('2027-08-07')
    expect(await state(c.id)).toBe('owner_notified')
    await free(one, 'cases', c.id)
    expect((await decide(one, c.id, 'counted')).body.error.code).toBe('too_early')
    await day('2027-08-08')
    expect(await state(c.id)).toBe('in_review')
    expect((await decide(one, c.id, 'counted', 'ok')).status).toBe(400)
    expect((await decide(one, c.id, 'counted')).body).toEqual({ state: 'counted' })
    expect(await Case.findById(c.id)).toMatchObject({ points: 70, tracked: false, rulesVersion: '1' })
    const events = (await CaseEvent.find({ case: c.id }).sort('_id')).map((e) => e.to)
    expect(events.slice(-4)).toEqual(['submitted', 'owner_notified', 'in_review', 'counted'])
  })

  it('needs two different checkers when nothing was returned', async () => {
    await day('2027-08-10')
    const c = await newCase()
    await prove(c); await notify(c.id)
    await day('2027-08-18')
    await free(one, 'cases', c.id); await free(two, 'cases', c.id)
    expect((await decide(one, c.id, 'counted')).body).toEqual({ state: 'in_review', waitingFor: 1 })
    expect((await decide(one, c.id, 'counted')).body).toEqual({ state: 'in_review', waitingFor: 1 })
    expect((await decide(two, c.id, 'counted')).body).toEqual({ state: 'counted' })
    expect((await Case.findById(c.id)).points).toBe(0)
  })

  it('never loses a vote when two checkers decide at the same moment', async () => {
    const c = await newCase()
    await Case.updateOne({ _id: c.id }, { state: 'in_review' })
    await prove(c)
    await free(one, 'cases', c.id); await free(two, 'cases', c.id)
    const results = await Promise.all([decide(one, c.id, 'counted'), decide(two, c.id, 'counted')])
    const saved = (await Case.findById(c.id)).votes.length
    expect(saved).toBe(results.filter((r) => r.status === 200).length)
    for (const r of results.filter((x) => x.status !== 200)) expect(r.body.error.code).toBe('changed')
  })

  it('needs two people when the owner could not be reached twice, even with a good result', async () => {
    const c = await newCase({ returned: 1400000 })
    await prove(c)
    await notify(c.id, { reached: false, note: 'Nobody answered' })
    expect(await state(c.id)).toBe('submitted')
    await notify(c.id, { how: 'other', reached: false, note: 'Second number is off' })
    expect(await Case.findById(c.id)).toMatchObject({ state: 'in_review', ownerUnreached: true })
    await free(one, 'cases', c.id); await free(two, 'cases', c.id)
    expect((await decide(one, c.id, 'counted')).body.waitingFor).toBe(1)
    expect((await decide(two, c.id, 'counted')).body.state).toBe('counted')
  })

  it('writes one call down once when its answer was lost, so the owner is not passed over', async () => {
    const c = await newCase({ returned: 1400000 })
    await prove(c)
    const call = { id: 'a'.repeat(24), reached: false, note: 'Nobody answered' }
    for (let i = 0; i < 2; i++) expect((await notify(c.id, call)).status).toBe(200)
    expect(await state(c.id)).toBe('submitted')
    expect((await Case.findById(c.id)).notices).toHaveLength(1)
    // A second real call still counts, and a repeat after it changes nothing either.
    const next = { ...call, id: 'b'.repeat(24) }
    for (let i = 0; i < 2; i++) expect((await notify(c.id, next)).status).toBe(200)
    expect(await Case.findById(c.id)).toMatchObject({ state: 'in_review', ownerUnreached: true })
    expect((await Case.findById(c.id)).notices).toHaveLength(2)
  })

  it('cannot count without proof of the stay, and can be taken back until it counts', async () => {
    const c = await newCase({ returned: 1400000 })
    await Case.updateOne({ _id: c.id }, { state: 'in_review' })
    await free(one, 'cases', c.id)
    expect((await decide(one, c.id, 'counted')).body.error.code).toBe('stay_not_proven')
    expect((await c.call('delete', '/case')).status).toBe(200)
    expect(await state(c.id)).toBe('refunded_full')
    expect((await c.call('post', '/case', { true: true })).status).toBe(200)
    await Case.updateOne({ _id: c.id }, { state: 'counted', points: 100 })
    expect((await c.call('delete', '/case')).status).toBe(409)
  })

  it('ends the check of the stay when it is taken back, so that the move-in date can be put right', async () => {
    const c = await newCase({ returned: 1400000 })
    const status = async () => (await Stay.findById(c.stay)).verification.status
    await free(one, 'stays', c.stay)
    expect([await status(), (await at(one, 'get', `stays/${c.stay}`)).status]).toEqual(['asked', 200])
    expect((await c.call('patch', '', { movedIn: '2026-08-05' })).body.error.code).toBe('locked')
    expect((await c.call('delete', '/case')).status).toBe(200)
    expect([await status(), (await at(one, 'get', `stays/${c.stay}`)).status, (await at(one, 'get', `stays/${c.stay}/files/${c.file}/link`)).status]).toEqual(['none', 404, 404])
    expect((await at(one, 'get', '')).body.items.map((i) => i.id)).not.toContain(c.stay)
    expect((await c.call('patch', '', { movedIn: '2026-08-05' })).status).toBe(200)
    // Sent again, it is checked again.
    expect((await c.call('post', '/case', { true: true })).status).toBe(200)
    expect(await status()).toBe('asked')
  })

  it('keeps what a checker decided about the stay when it is taken back', async () => {
    const c = await newCase({ returned: 1400000 })
    for (const status of ['proven', 'refused']) {
      await Stay.updateOne({ _id: c.stay }, { verification: { status, reason: 'Test reason', askedAt: new Date(clock) } })
      expect((await c.call('delete', '/case')).status).toBe(200)
      expect((await Stay.findById(c.stay)).verification).toMatchObject({ status, reason: 'Test reason' })
      await c.call('post', '/case', { true: true })
    }
  })

  it('goes on with the check of the stay while a review waits for the same proof', async () => {
    const c = await newCase({ returned: 1400000 })
    const { student, building } = await Stay.findById(c.stay)
    await StudentReview.create({ stay: c.stay, student, building, scores: [3, 4, 4, 4, 5], text: 'Rooms are fine. Dinner repeats every three days.', when: 'now', sentAt: new Date(clock) })
    expect((await c.call('delete', '/case')).status).toBe(200)
    expect((await Stay.findById(c.stay)).verification.status).toBe('asked')
    // A review that is deleted, or decided, waits for nothing.
    for (const change of [{ deletedAt: new Date(clock) }, { deletedAt: null, status: 'refused' }]) {
      await c.call('post', '/case', { true: true })
      await StudentReview.updateOne({ stay: c.stay }, change)
      expect((await c.call('delete', '/case')).status).toBe(200)
      expect((await Stay.findById(c.stay)).verification.status).toBe('none')
    }
  })

  it('can be sent only with a result, only as true, and only once', async () => {
    const c = await newCase({ send: false })
    expect((await c.call('post', '/case', {})).status).toBe(400)
    expect((await c.call('post', '/case', { true: true })).status).toBe(200)
    expect((await c.call('post', '/case', { true: true })).status).toBe(409)
    await day('2027-06-05')
    const early = await newCase({ send: false })
    expect((await early.call('post', '/case', { true: true })).body.error.code).toBe('no_result_yet')
    await day('2027-08-20')
  })

  it('locks the facts once it is sent, but never money that comes back later', async () => {
    const c = await newCase()
    expect((await c.call('put', '/cuts', { cuts: [] })).status).toBe(409)
    expect((await c.call('patch', '', { deposit: 100000 })).status).toBe(409)
    expect((await c.student.delete(`/api/stays/${c.stay}/files/${c.file}`).set('Origin', ORIGIN)).status).toBe(409)
    await Case.updateOne({ _id: c.id }, { state: 'counted', points: 0 })
    expect((await c.call('post', '/refunds', { amount: 1400000, on: '2027-08-19' })).status).toBe(200)
    // It goes back to the checkers by itself, so that the PG gets the better result.
    expect(await Case.findById(c.id)).toMatchObject({ state: 'submitted', points: undefined, votes: [] })
    const last = (await CaseEvent.find({ case: c.id }).sort('_id')).slice(-2).map((e) => [e.from, e.to])
    expect(last).toEqual([['counted', 'refunded_full'], ['refunded_full', 'submitted']])
  })

  it('is not told to the student before it is decided who said what', async () => {
    const c = await newCase()
    await Case.updateOne({ _id: c.id }, { votes: [{ reviewer: '0123456789abcdef01234567', decision: 'counted', reason: 'secret note', at: new Date() }] })
    const text = JSON.stringify((await c.student.get(`/api/stays/${c.stay}`)).body)
    expect(text).not.toMatch(/secret note|0123456789abcdef01234567/)
  })
})

it('the queue shows what waits, what it is about, and what to look at first', async () => {
  const c = await newCase()
  const { items } = (await at(one, 'get', '')).body
  expect(items.find((i) => i.id === c.stay)).toMatchObject({ kind: 'stay', pg: c.pg.name })
  expect(items.find((i) => i.id === c.id)).toMatchObject({ kind: 'case', what: 'not_refunded', flags: expect.arrayContaining(['stay_first']) })
  expect(JSON.stringify(items)).not.toMatch(/Test Student|example\.test/)
})

describe('the student and what the checkers wrote', () => {
  it('gets everything about them in the download, but not who decided or how anyone voted', async () => {
    const c = await newCase()
    await prove(c)
    await Case.updateOne({ _id: c.id }, { state: 'in_review' })
    await free(one, 'cases', c.id)
    await decide(one, c.id, 'counted', 'A note between checkers only.')
    const { text, body } = await c.student.get('/api/me/data')
    expect(body.stays[0]).toMatchObject({ proof: 'proven', case: { state: 'in_review' } })
    const reviewer = String((await Case.findById(c.id)).votes[0].reviewer)
    for (const secret of ['between checkers', reviewer, 'votes', 'notices', '"by"']) expect(text).not.toContain(secret)
  })

  it('an admin with a link to the PG cannot handle the notice to the owner either', async () => {
    const c = await newCase()
    await prove(c)
    await at(admin, 'post', `cases/${c.id}/declare`, { free: false })
    expect((await notify(c.id)).body.error.code).toBe('conflict')
    expect(await state(c.id)).toBe('submitted')
  })
})

describe('a stay that was checked', () => {
  it('cannot be moved to another PG or to other dates, so the proof stays true', async () => {
    const c = await newCase({ send: false })
    await Stay.updateOne({ _id: c.stay }, { verification: { status: 'proven', route: 'B' } })
    const other = await addPg({ name: 'Test PG Elsewhere' })
    expect((await c.call('patch', '', { building: other.id })).body.error.code).toBe('locked')
    expect((await c.call('patch', '', { movedIn: '2026-06-01' })).body.error.code).toBe('locked')
    // Everything else, and the same values again, still save.
    expect((await c.call('patch', '', { building: c.pg.id, movedIn: '2026-08-04', noticeDays: 15 })).status).toBe(200)
    expect(await Stay.findById(c.stay)).toMatchObject({ building: c.pg._id, movedIn: '2026-08-04', noticeDays: 15 })
  })
})

describe('after the case is sent', () => {
  it('a case that was left out can be taken back, improved and sent again', async () => {
    const c = await newCase({ papers: false })
    await Case.updateOne({ _id: c.id }, { state: 'excluded', countedAt: new Date(clock), decision: { reason: 'The agreement names another PG.' } })
    expect((await uploadFile(c.student, c.stay, PNG, { type: 'agreement' })).status).toBe(200)
    expect((await c.call('delete', '/case')).status).toBe(200)
    expect(await Case.findById(c.id)).toMatchObject({ state: 'not_refunded', votes: [], countedAt: undefined })
    expect((await c.call('post', '/case', { true: true })).status).toBe(200)
    // What counts, or is disputed, stays.
    for (const state of ['counted', 'disputed']) {
      await Case.updateOne({ _id: c.id }, { state })
      expect([state, (await c.call('delete', '/case')).status]).toEqual([state, 409])
    }
  })

  it('the student can still mark a message as sent, and the check goes on', async () => {
    const c = await newCase()
    await Case.updateOne({ _id: c.id }, { state: 'owner_notified', replyBy: '2027-09-01' })
    expect((await c.call('post', '/messages/demand/sent', { language: 'en', own: true })).status).toBe(200)
    expect(await Case.findById(c.id)).toMatchObject({ state: 'owner_notified', replyBy: '2027-09-01', sent: [{ type: 'demand' }] })
    // Everything else stays locked.
    expect((await c.call('put', '/cuts', { cuts: [] })).status).toBe(409)
  })

  it('no message about money that came back', async () => {
    const c = await newCase({ returned: 1400000 })
    expect((await c.call('get', '/messages/demand')).body.error.code).toBe('not_yet')
  })
})
