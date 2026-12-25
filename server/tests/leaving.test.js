import { beforeAll, describe, expect, it } from 'vitest'
import { Case } from '../src/models/Case.js'
import { CaseEvent } from '../src/models/CaseEvent.js'
import { syncCases } from '../src/services/cases.js'
import { ORIGIN, addPg, post, signIn, testApp, useDb } from './helpers.js'

useDb()

let clock = Date.parse('2027-05-31T06:00:00Z')
const day = (date) => { clock = Date.parse(`${date}T06:00:00Z`) }
let app, student
beforeAll(async () => { app = testApp({ now: () => clock }); student = await signIn(app, 'student1') })

const call = (method, path, body) => student[method](`/api/stays/${path}`).set('Origin', ORIGIN).send(body)
const read = async (id) => (await student.get(`/api/stays/${id}`)).body.stay.case
async function newStay(change) {
  const { body: { id } } = await post(student, '/api/stays', { building: (await addPg()).id, movedIn: '2026-08-04' })
  await call('patch', id, { deposit: 1400000, rent: 700000, depositHow: 'upi', refundDays: 30, noticeDays: 30, finished: true, step: 5, ...change })
  return id
}

describe('leaving, step by step', () => {
  it('goes from living there to the money coming back late, and writes down every change', async () => {
    day('2027-04-20')
    const id = await newStay()
    expect(await read(id)).toMatchObject({ state: 'active' })
    await call('put', `${id}/leave-on`, { on: '2027-05-31' })
    expect(await read(id)).toMatchObject({ leaveOn: '2027-05-31', noticeBy: '2027-05-01' })
    day('2027-04-28')
    await call('put', `${id}/notice`, { on: '2027-04-28' })
    expect((await read(id)).state).toBe('notice_given')
    day('2027-05-31')
    const cuts = [{ reason: 'Repainting', amount: 300000, response: 'refused' }, { reason: 'Cleaning', amount: 50000, response: 'accepted' }]
    expect((await call('put', `${id}/moved-out`, { on: '2027-05-31', cuts })).status).toBe(200)
    expect(await read(id)).toMatchObject({ state: 'moved_out', dueOn: '2027-06-30', owed: 1350000, returned: 0, limitOn: '2029-06-30' })
    day('2027-07-03')
    expect((await read(id)).state).toBe('refund_due')
    day('2027-07-05')
    await call('post', `${id}/refunds`, { amount: 1350000, on: '2027-07-05' })
    expect(await read(id)).toMatchObject({ state: 'refunded_full', onTime: false, fullOn: '2027-07-05' })

    const { _id } = await Case.findOne({ stay: id })
    const events = await CaseEvent.find({ case: _id }).sort('at').lean()
    expect(events.map((e) => [e.action, e.from, e.to])).toEqual([
      ['leave_on', 'active', 'active'], ['notice', 'active', 'notice_given'], ['moved_out', 'notice_given', 'moved_out'], ['refund', 'moved_out', 'refunded_full'],
    ])
    expect(events.every((e) => e.who && e.at)).toBe(true)
  })

  it('can go straight from living there to moved out', async () => {
    day('2027-05-31')
    const id = await newStay()
    await call('put', `${id}/moved-out`, { on: '2027-05-30' })
    expect(await read(id)).toMatchObject({ state: 'moved_out', dueOn: '2027-06-29' })
  })

  it('uses 30 days when nothing was agreed, and follows a later change of the agreed days', async () => {
    const id = await newStay({ refundDays: null })
    await call('put', `${id}/moved-out`, { on: '2027-05-31' })
    expect((await read(id)).dueOn).toBe('2027-06-30')
    await call('patch', id, { refundDays: 10 })
    expect((await read(id)).dueOn).toBe('2027-06-10')
  })

  it('can undo a mistake', async () => {
    const id = await newStay()
    await call('put', `${id}/notice`, { on: '2027-05-20' })
    await call('put', `${id}/moved-out`, { on: '2027-05-31' })
    await call('delete', `${id}/moved-out`)
    expect(await read(id)).toMatchObject({ state: 'notice_given' })
    expect((await read(id)).dueOn).toBeUndefined()
    await call('delete', `${id}/notice`)
    expect((await read(id)).state).toBe('active')
  })

  it('refuses dates and amounts that make no sense', async () => {
    const id = await newStay()
    for (const [method, path, body] of [
      ['put', 'leave-on', { on: '2026-01-01' }], ['put', 'notice', { on: '2027-06-01' }], ['put', 'moved-out', { on: '2027-06-01' }], ['put', 'moved-out', { on: '2026-08-01' }],
      ['put', 'moved-out', { on: '2027-05-31', cuts: [{ reason: '', amount: 1 }] }], ['put', 'moved-out', { on: '2027-05-31', cuts: [{ reason: 'x', amount: -5 }] }],
    ]) expect([path, body, (await call(method, `${id}/${path}`, body)).status]).toEqual([path, body, 400])
    // A cut can be accepted, and a refund saved, only after moving out.
    expect((await call('put', `${id}/cuts`, { cuts: [{ reason: 'Cleaning', amount: 50000, response: 'accepted' }] })).status).toBe(409)
    expect((await call('post', `${id}/refunds`, { amount: 100, on: '2027-05-31' })).status).toBe(409)
    await call('put', `${id}/moved-out`, { on: '2027-05-31' })
    expect((await call('post', `${id}/refunds`, { amount: 100, on: '2027-06-20' })).status).toBe(400)
    expect((await call('post', `${id}/refunds`, { amount: 1400100, on: '2027-05-31' })).status).toBe(400)
  })

  it('counts a refund once when its answer was lost and it is sent again', async () => {
    day('2027-05-31')
    const id = await newStay()
    await call('put', `${id}/moved-out`, { on: '2027-05-31' })
    const send = (refund) => call('post', `${id}/refunds`, { amount: 500000, on: '2027-05-31', ...refund })
    const [first, second, third] = ['a', 'b', 'c'].map((letter) => letter.repeat(24))
    for (let i = 0; i < 2; i++) expect((await send({ id: first })).status).toBe(200)
    expect(await read(id)).toMatchObject({ returned: 500000, refunds: [{ id: first, amount: 500000, on: '2027-05-31' }] })
    // The same money cannot be another amount. The page shows what is saved.
    expect((await send({ id: first, amount: 600000 })).status).toBe(409)
    // Another refund of the same amount on the same day is real.
    expect((await send({ id: second })).status).toBe(200)
    expect((await read(id)).returned).toBe(1000000)
    // Both at the same moment.
    await Promise.all([send({ id: third, amount: 100000 }), send({ id: third, amount: 100000 })])
    expect(await read(id)).toMatchObject({ returned: 1100000, refunds: [{ id: first }, { id: second }, { id: third }] })
    const { _id } = await Case.findOne({ stay: id })
    expect(await CaseEvent.countDocuments({ case: _id, action: 'refund' })).toBe(3)
    const other = await signIn(app, 'student2')
    expect((await other.post(`/api/stays/${id}/refunds`).set('Origin', ORIGIN).send({ id: first, amount: 500000, on: '2027-05-31' })).status).toBe(404)
    expect((await send({ id: 'not an id' })).status).toBe(400)
  })

  it('lets a student take back an accepted cut, and correct a refund', async () => {
    const id = await newStay()
    await call('put', `${id}/moved-out`, { on: '2027-05-31', cuts: [{ reason: 'Cleaning', amount: 50000, response: 'accepted' }] })
    await call('put', `${id}/cuts`, { cuts: [{ reason: 'Cleaning', amount: 50000, response: 'refused' }] })
    expect((await read(id)).owed).toBe(1400000)
    await call('post', `${id}/refunds`, { amount: 400000, on: '2027-05-31' })
    const { refunds, state } = await read(id)
    expect(state).toBe('refunded_part')
    await call('delete', `${id}/refunds/${refunds[0].id}`)
    expect(await read(id)).toMatchObject({ state: 'moved_out', returned: 0 })
  })

  it('keeps what the student wrote about each photo', async () => {
    const id = await newStay()
    await call('put', `${id}/checks/wall`, { changed: true, note: 'Damp from outside' })
    await call('put', `${id}/checks/bed`, { changed: false })
    await call('put', `${id}/checks/wall`, { changed: true, note: 'Damp. I told them in January.' })
    expect((await read(id)).checks).toEqual([{ area: 'wall', changed: true, note: 'Damp. I told them in January.' }, { area: 'bed', changed: false }])
  })

  it('writes down the changes that only time makes, once', async () => {
    day('2027-05-31')
    const id = await newStay()
    await call('put', `${id}/moved-out`, { on: '2027-05-31' })
    const { _id } = await Case.findOne({ stay: id })
    for (const date of ['2027-06-30', '2027-06-30', '2027-07-30', '2027-07-31']) { day(date); await syncCases({ now: () => clock }) }
    const events = await CaseEvent.find({ case: _id, action: 'time' }).sort('at').lean()
    expect(events.map((e) => [e.from, e.to, e.who])).toEqual([['moved_out', 'refund_due', undefined], ['refund_due', 'not_refunded', undefined]])
  })
})
