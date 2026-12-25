import request from 'supertest'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Building } from '../src/models/Building.js'
import { Case } from '../src/models/Case.js'
import { OldResult } from '../src/models/OldResult.js'
import { Operator } from '../src/models/Operator.js'
import { RatingSnapshot } from '../src/models/RatingSnapshot.js'
import { User } from '../src/models/User.js'
import { publishMonth } from '../src/services/publish.js'
import { ORIGIN, addPg, post, signIn, testApp, useDb } from './helpers.js'
import { addRecord } from '../scripts/records.js'

useDb()

const on = { env: { PUBLIC_RATINGS: 'true' } }
let visitor, off
beforeAll(() => { visitor = request(testApp(on)); off = request(testApp()) })
beforeEach(() => Promise.all([Building, Case, OldResult, Operator, RatingSnapshot].map((m) => m.deleteMany({}))))

const publish = (date) => publishMonth({ now: () => Date.parse(`${date}T06:00:00+05:30`) })
const pgOf = async (pg) => (await visitor.get(`/api/pgs/${pg.id}`)).body.pg

describe('publishing', () => {
  it('happens once a month, with what was counted before the 1st', async () => {
    const pg = await addPg()
    for (let i = 0; i < 5; i++) await addRecord({ building: pg._id, countedAt: '2027-06-30' })
    expect((await pgOf(pg)).record).toEqual({ tier: 'none', disputed: 0 })
    await publish('2027-07-01')
    expect((await pgOf(pg)).record).toMatchObject({ tier: 'early', rating: 5, cases: 5, month: '2027-07' })
    // Counted on 2 July: it stays invisible until 1 August, so that nobody can guess who reported.
    await addRecord({ building: pg._id, points: 0, countedAt: '2027-07-02' })
    await publish('2027-07-03')
    expect((await pgOf(pg)).record).toMatchObject({ cases: 5, none: 0 })
    await publish('2027-08-01')
    expect((await pgOf(pg)).record).toMatchObject({ cases: 6, none: 1, rating: 4.2, month: '2027-08' })
  })

  it('catches up when the server was away on the 1st, without showing anything newer', async () => {
    const pg = await addPg()
    for (let i = 0; i < 4; i++) await addRecord({ building: pg._id })
    await addRecord({ building: pg._id, countedAt: '2027-07-04' })
    await publish('2027-07-09')
    const { record } = await pgOf(pg)
    expect(record).toMatchObject({ tier: 'counts', cases: 4 })
    expect(record.rating).toBeUndefined()
    expect(record.lines).toBeUndefined()
  })

  it('never shows a wait below 0 days, also from a month that was published with one', async () => {
    const pg = await addPg({ operator: await Operator.create({ name: 'Test Operator' }) })
    for (let i = 0; i < 5; i++) await addRecord({ building: pg._id })
    await publish('2027-07-01')
    await RatingSnapshot.updateMany({}, { $set: { 'record.wait': -2 } })
    const page = await pgOf(pg)
    expect([page.record.wait, page.operator.record.wait]).toEqual([0, 0])
    expect((await visitor.get('/api/pgs')).body.pgs[0].record.wait).toBe(0)
    // A record without a wait does not get one.
    await RatingSnapshot.updateMany({}, { $unset: { 'record.wait': 1 } })
    expect((await pgOf(pg)).record).not.toHaveProperty('wait')
  })

  it('can run twice, or on two servers at once, and publishes once', async () => {
    const pg = await addPg()
    await addRecord({ building: pg._id })
    await Promise.all([publish('2027-07-01'), publish('2027-07-01')]); await publish('2027-07-01')
    expect(await RatingSnapshot.countDocuments({ subject: pg._id })).toBe(1)
  })

  it('shows 4 cases without stars and 5 with, and only says "not enough" for 1 or 2', async () => {
    const [two, four, five] = await Promise.all([2, 4, 5].map((n) => addPg({ name: `Test PG ${n}` })))
    for (const [pg, times] of [[two, 2], [four, 4], [five, 5]]) for (let i = 0; i < times; i++) await addRecord({ building: pg._id })
    await publish('2027-07-01')
    expect((await pgOf(two)).record).toEqual({ tier: 'few', disputed: 0, month: '2027-07' })
    expect((await pgOf(four)).record.rating).toBeUndefined()
    expect((await pgOf(five)).record.rating).toBe(5)
  })

  it('sends the shares of part refunds from 5 cases on, never below, and nothing while ratings are off', async () => {
    const part = { points: 35, returned: 350000 }
    const pgs = await Promise.all([1, 2, 3, 4, 5, 10].map(async (n) => [n, await addPg({ name: `Test PG ${n}` })]))
    for (const [n, pg] of pgs) for (let i = 0; i < n; i++) await addRecord({ building: pg._id, ...(i < 2 && part) })
    await publish('2027-07-01')
    const list = async (app) => new Map((await app.get('/api/pgs')).body.pgs.map((p) => [p.name, p]))
    const shown = await list(visitor)
    for (const [n, pg] of pgs) {
      for (const { record } of [shown.get(pg.name), await pgOf(pg)]) expect(record.parts, `${n} cases`).toEqual(n < 5 ? undefined : [0.25, 0.25])
      expect(shown.get(pg.name).record.lines).toBeUndefined()
      expect((await off.get(`/api/pgs/${pg.id}`)).body.pg).not.toHaveProperty('record')
      expect((await list(off)).get(pg.name)).not.toHaveProperty('record')
    }
  })

  it('never counts a disputed case, and says how many there are', async () => {
    const pg = await addPg()
    for (let i = 0; i < 5; i++) await addRecord({ building: pg._id })
    await addRecord({ building: pg._id, state: 'disputed', points: 0 })
    await publish('2027-07-01')
    expect((await pgOf(pg)).record).toMatchObject({ cases: 5, rating: 5, disputed: 1 })
  })

  it('keeps the tip for the owner out of every public answer', async () => {
    const pg = await addPg()
    for (let i = 0; i < 5; i++) await addRecord({ building: pg._id, points: i ? 100 : 0 })
    await publish('2027-07-01')
    expect((await RatingSnapshot.findOne({ subject: pg._id })).better).toBe(4.7)
    for (const path of [`/api/pgs/${pg.id}`, '/api/pgs']) expect((await visitor.get(path)).text).not.toContain('better')
  })

  it('never shows who a case is about', async () => {
    const pg = await addPg()
    for (let i = 0; i < 6; i++) await addRecord({ building: pg._id, months: [{}], review: {} })
    await publish('2027-07-01')
    const ids = (await Case.find()).flatMap((c) => [c.id, String(c.stay), String(c.student)])
    for (const path of [`/api/pgs/${pg.id}`, '/api/pgs']) {
      const { text } = await visitor.get(path)
      expect(text).not.toMatch(/Test Hidden|hidden\d+@|"R\d+"|2027-05-31|2027-06-20|countedAt/)
      for (const id of ids) expect(text).not.toContain(id)
    }
  })
})

describe('a student who deletes their account', () => {
  it('leaves the result of a counted case behind, with nothing that points to them', async () => {
    const pg = await addPg()
    for (let i = 0; i < 4; i++) await addRecord({ building: pg._id })
    const agent = await signIn(testApp(on), 'student77')
    const me = await User.findOne({ email: 'student77@example.test' })
    const { stay } = await addRecord({ building: pg._id, points: 0, student: me })
    await publish('2027-07-01')
    const before = (await pgOf(pg)).record
    expect((await agent.delete('/api/me').set('Origin', ORIGIN).send({ sure: true })).status).toBe(200)
    expect(await Case.countDocuments({ student: me._id })).toBe(0)
    const [kept] = await OldResult.find().lean()
    expect(kept).toMatchObject({ points: 0, deposit: 1400000, returned: 0 })
    for (const id of [me.id, stay.id]) expect(JSON.stringify(kept)).not.toContain(id)
    await publish('2027-08-01')
    expect((await pgOf(pg)).record).toEqual({ ...before, month: '2027-08' })
  })
})

describe('the same stay never counts twice', () => {
  const clock = { now: () => Date.parse('2027-09-01T06:00:00Z') }
  const start = async (name) => {
    const agent = await signIn(testApp(clock), name)
    return { agent, me: await User.findOne({ email: `${name}@example.test` }) }
  }
  // The whole way through the site, up to sending the case.
  async function send(agent, building, movedIn = '2026-08-04', movedOut = '2027-05-31') {
    const { id } = (await post(agent, '/api/stays', { building, movedIn })).body
    const call = (method, path, body) => agent[method](`/api/stays/${id}${path}`).set('Origin', ORIGIN).send(body)
    await call('patch', '', { deposit: 1400000, rent: 700000, depositHow: 'upi', finished: true })
    await call('put', '/moved-out', { on: movedOut })
    await call('post', '/refunds', { amount: 1400000, on: movedOut })
    const { status, body } = await call('post', '/case', { true: true })
    return [status, body.error?.code]
  }
  const forgetMe = (agent) => agent.delete('/api/me').set('Origin', ORIGIN).send({ sure: true })

  it('also not after the account was deleted and opened again', async () => {
    const [pg, other] = [await addPg(), await addPg({ name: 'Test Other' })]
    const first = await start('student81')
    await addRecord({ building: pg._id, student: first.me })
    expect((await forgetMe(first.agent)).status).toBe(200)

    const { agent } = await start('student81')
    expect(await send(agent, pg.id)).toEqual([409, 'already_counted'])
    // Another first day does not help while the two stays share days.
    expect(await send(agent, pg.id, '2027-01-01', '2027-06-30')).toEqual([409, 'already_counted'])
    // Another PG, an earlier or a later stay in this one, and another student are all fine.
    expect(await send(agent, other.id)).toEqual([200, undefined])
    expect(await send(agent, pg.id, '2025-07-01', '2026-05-31')).toEqual([200, undefined])
    expect(await send(agent, pg.id, '2027-06-05', '2027-07-31')).toEqual([200, undefined])
    expect(await send((await start('student82')).agent, pg.id)).toEqual([200, undefined])
  })

  it('also not with two records in one account, whether the first one waits, counts or is disputed', async () => {
    for (const [i, state] of ['submitted', 'counted', 'disputed'].entries()) {
      const pg = await addPg({ name: `Test Twice ${i}` })
      const { agent, me } = await start(`student${90 + i}`)
      await addRecord({ building: pg._id, student: me, state })
      expect([state, ...await send(agent, pg.id)]).toEqual([state, 409, 'already_counted'])
    }
  })

  it('a result that was left out or never sent does not stand in the way', async () => {
    for (const [i, state] of ['excluded', 'refunded_full'].entries()) {
      const pg = await addPg({ name: `Test Free ${i}` })
      const { agent, me } = await start(`student${95 + i}`)
      await addRecord({ building: pg._id, student: me, state })
      expect([state, ...await send(agent, pg.id)]).toEqual([state, 200, undefined])
      expect((await forgetMe(agent)).status).toBe(200)
      expect(await OldResult.countDocuments({ building: pg._id })).toBe(0)
    }
  })

  it('keeps only a mark that shows nobody who it was', async () => {
    const pg = await addPg()
    const { agent, me } = await start('student83')
    await addRecord({ building: pg._id, student: me })
    await forgetMe(agent)
    const [kept] = await OldResult.find().lean()
    expect(kept.mark).toMatch(/^[\w-]{43}$/)
    for (const secret of [me.id, me.googleId, me.email, me.name]) expect(JSON.stringify(kept)).not.toContain(secret)
  })
})

describe('one owner with several PGs', () => {
  it('has one record across all of them, and each PG shows the owner', async () => {
    const operator = await Operator.create({ name: 'Test Homes', earlierNames: ['Old Test Homes'] })
    const [a, b, hidden] = await Promise.all([addPg({ name: 'Test A', operator }), addPg({ name: 'Test B', operator, earlierNames: ['Test Before'] }), addPg({ name: 'Test Hidden Place', operator, status: 'hidden' })])
    for (let i = 0; i < 3; i++) await addRecord({ building: a._id })
    for (let i = 0; i < 2; i++) await addRecord({ building: b._id, points: 0 })
    await addRecord({ building: hidden._id, points: 0 })
    await publish('2027-07-01')
    const { body } = await visitor.get(`/api/operators/${operator.id}`)
    expect(body.operator).toMatchObject({ name: 'Test Homes', earlierNames: ['Old Test Homes'], record: { cases: 6, full: 3, none: 3, tier: 'early' } })
    expect(body.operator.pgs.map((p) => p.name)).toEqual(['Test A', 'Test B'])
    const shown = (await pgOf(a)).operator
    expect(shown).toMatchObject({ id: operator.id, name: 'Test Homes', record: { cases: 6, full: 3 } })
    expect(shown.record.lines).toBeUndefined()
    expect((await visitor.get('/api/operators/0123456789abcdef01234567')).status).toBe(404)
  })
})

describe('the real monthly cost', () => {
  it('uses only payments that a checker saw, in proven stays, and says how many students it comes from', async () => {
    const pg = await addPg({ rent: 700000 })
    const seen = [{ electricity: 60000, other: 20000 }, { electricity: 80000, other: 20000 }]
    await addRecord({ building: pg._id, months: seen })
    await addRecord({ building: pg._id, months: seen })
    await addRecord({ building: pg._id, months: [...seen, { electricity: 900000, checked: false }] })
    await addRecord({ building: pg._id, months: [{ electricity: 900000 }], proven: false })
    await publish('2027-07-01')
    expect((await pgOf(pg)).cost).toEqual({ students: 3, total: 790000, parts: { rent: 700000, electricity: 70000, other: 20000 } })
    expect((await visitor.get('/api/pgs?max=7500')).body.pgs).toEqual([])
    expect((await visitor.get('/api/pgs?max=8000')).body.pgs).toHaveLength(1)
  })
})

describe('sorting', () => {
  it('puts the best deposit rating first, then PGs with counts, the one that gave more back first, then unknown ones', async () => {
    const pgs = await Promise.all(['Test None', 'Test Low', 'Test High', 'Test Counts', 'Test Counts, less back'].map((name) => addPg({ name })))
    for (let i = 0; i < 5; i++) { await addRecord({ building: pgs[1]._id, points: 0 }); await addRecord({ building: pgs[2]._id }) }
    for (let i = 0; i < 4; i++) { await addRecord({ building: pgs[3]._id, ...(i === 0 && { points: 0 }) }); await addRecord({ building: pgs[4]._id, ...(i && { points: 0 }) }) }
    await publish('2027-07-01')
    expect((await visitor.get('/api/pgs?sort=deposit')).body.pgs.map((p) => p.name)).toEqual(['Test High', 'Test Low', 'Test Counts', 'Test Counts, less back', 'Test None'])
  })
})

describe('switched off, as it is by default', () => {
  it('no public address says a word about ratings, reviews, questions or real costs', async () => {
    const operator = await Operator.create({ name: 'Test Homes' })
    const pg = await addPg({ operator, rent: 700000 })
    for (let i = 0; i < 5; i++) await addRecord({ building: pg._id, months: [{ electricity: 50000 }], review: {} })
    await publish('2027-07-01')
    const { body } = await off.get(`/api/pgs/${pg.id}`)
    for (const key of ['record', 'reviews', 'cost', 'questions']) expect(body.pg[key]).toBeUndefined()
    expect(JSON.stringify((await off.get('/api/pgs')).body)).not.toMatch(/record|review|cost|rating/)
    expect((await off.get(`/api/operators/${operator.id}`)).status).toBe(404)
    // An old address can still ask for an order that needs ratings. It gets the usual one, and nothing about ratings.
    await addPg({ name: 'Test Near', walkMinutes: 2 })
    for (const sort of ['deposit', 'reviews']) {
      const res = await off.get(`/api/pgs?sort=${sort}`)
      expect(res.status).toBe(200)
      expect(res.body).toEqual((await off.get('/api/pgs?sort=walk')).body)
      expect(JSON.stringify(res.body)).not.toMatch(/record|review|cost|rating|sort/)
    }
    expect((await off.get('/api/me')).body.ratings).toBe(false)
    expect((await visitor.get('/api/me')).body.ratings).toBe(true)
  })
})
