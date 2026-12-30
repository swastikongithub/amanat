import { beforeAll, describe, expect, it } from 'vitest'
import { User } from '../src/models/User.js'
import { Case } from '../src/models/Case.js'
import { Evidence } from '../src/models/Evidence.js'
import { Payment } from '../src/models/Payment.js'
import { Stay } from '../src/models/Stay.js'
import { ORIGIN, PNG, addPg, memoryStore, post, signIn, testApp, uploadFile, useDb } from './helpers.js'

useDb()

const files = memoryStore()
let app, pg
beforeAll(async () => { app = testApp({ files }); pg = await addPg({ name: 'Test PG Home' }) })
const patch = (agent, id, body) => agent.patch(`/api/stays/${id}`).set('Origin', ORIGIN).send(body)

describe('a stay', () => {
  it('can be saved half-finished, and opens again at the same step', async () => {
    const student = await signIn(app, 'student1')
    const { body: { id } } = await post(student, '/api/stays', { building: pg.id, movedIn: '2026-12-01', room: '12' })
    await patch(student, id, { deposit: 1400000, rent: 700000, depositHow: 'upi', step: 3 })
    const again = await signIn(app, 'student1')
    const { stay } = (await again.get(`/api/stays/${id}`)).body
    expect(stay).toMatchObject({ step: 3, finished: false, deposit: 1400000, room: '12', pg: { name: 'Test PG Home', area: 'Law Gate' } })
    await patch(again, id, { refundDays: 45, noticeDays: 30, promised: ['meals', 'wifi'], noAgreement: false, step: 4 })
    await patch(again, id, { step: 5, finished: true })
    expect((await again.get('/api/stays')).body.stays[0]).toMatchObject({ id, finished: true, refundDays: 45, promised: ['meals', 'wifi'] })
  })

  it('refuses dates, amounts and PGs that make no sense', async () => {
    const student = await signIn(app, 'student2')
    const hidden = await addPg({ name: 'Test PG Hidden', status: 'hidden' })
    for (const body of [{ building: pg.id, movedIn: '2026-02-30' }, { building: pg.id, movedIn: '1999-01-01' }, { building: pg.id, movedIn: '2099-01-01' }, { building: pg.id }, { movedIn: '2026-12-01' }]) {
      expect((await post(student, '/api/stays', body)).status).toBe(400)
    }
    for (const building of [hidden.id, '0123456789abcdef01234567']) expect((await post(student, '/api/stays', { building, movedIn: '2026-12-01' })).status).toBe(404)
    const { body: { id } } = await post(student, '/api/stays', { building: pg.id, movedIn: '2026-12-01' })
    for (const body of [{ deposit: 0 }, { deposit: 1.5 }, { deposit: -100 }, { rent: 1e12 }, { refundDays: 400 }, { step: 6 }, { promised: ['gym'] }, { depositHow: 'gold' }]) {
      expect([body, (await patch(student, id, body)).status]).toEqual([body, 400])
    }
  })

  it('never begins after the notice or the last day', async () => {
    const student = await signIn(app, 'student4')
    const { body: { id } } = await post(student, '/api/stays', { building: pg.id, movedIn: '2026-01-04' })
    const put = (path, on) => student.put(`/api/stays/${id}/${path}`).set('Origin', ORIGIN).send({ on })
    await patch(student, id, { deposit: 1400000, finished: true })
    const wrong = { code: 'invalid', fields: [{ field: 'movedIn', problem: 'range' }] }
    expect((await put('notice', '2026-10-01')).status).toBe(200)
    expect((await patch(student, id, { movedIn: '2026-10-02' })).body.error).toEqual(wrong)
    expect((await patch(student, id, { movedIn: '2026-10-01' })).status).toBe(200)
    expect((await put('moved-out', '2026-10-31')).status).toBe(200)
    await student.delete(`/api/stays/${id}/notice`).set('Origin', ORIGIN)
    expect((await patch(student, id, { movedIn: '2026-11-01', room: '7' })).body.error).toEqual(wrong)
    // Nothing of a refused change is saved.
    expect((await student.get(`/api/stays/${id}`)).body.stay).toMatchObject({ movedIn: '2026-10-01', case: { movedOutOn: '2026-10-31' } })
    expect((await Stay.findById(id)).room).toBeUndefined()
    expect((await patch(student, id, { movedIn: '2026-10-31' })).status).toBe(200)
  })

  it('allows a refund time that was never agreed', async () => {
    const student = await signIn(app, 'student2')
    const { body: { id } } = await post(student, '/api/stays', { building: pg.id, movedIn: '2026-12-01' })
    await patch(student, id, { refundDays: 20 })
    await patch(student, id, { refundDays: null })
    expect((await student.get(`/api/stays/${id}`)).body.stay.refundDays).toBeUndefined()
  })
})

describe('settings and personal data', () => {
  it('treats a background of the first design as "By date", and still saves', async () => {
    const student = await signIn(testApp(), 'student77')
    await User.collection.updateOne({ email: 'student77@example.test' }, { $set: { background: { name: 'Lilac' } } })
    expect((await student.get('/api/me')).body.user.background).toEqual({ name: 'By date' })
    expect((await student.put('/api/me/settings').set('Origin', ORIGIN).send({ keepProof: true })).status).toBe(200)
    expect((await User.findOne({ email: 'student77@example.test' }).lean()).background.name).toBe('By date')
  })

  it('remembers for good that somebody saw the tour, and nobody can take that back', async () => {
    const student = await signIn(testApp(), 'student78')
    const put = (body) => student.put('/api/me/settings').set('Origin', ORIGIN).send(body)
    expect((await student.get('/api/me')).body.user.toured).toBe(false)
    expect((await put({ toured: true })).status).toBe(200)
    expect((await put({ toured: false })).status).toBe(400)
    // On another phone too.
    expect((await (await signIn(testApp(), 'student78')).get('/api/me')).body.user.toured).toBe(true)
  })

  it('keeps the background a student picked, and refuses anything that is not a colour', async () => {
    const student = await signIn(app, 'student1')
    const put = (background) => student.put('/api/me/settings').set('Origin', ORIGIN).send({ background })
    expect((await put({ name: 'My colours', colours: ['#112233', '#445566', '#778899'] })).status).toBe(200)
    expect((await student.get('/api/me')).body.user.background).toEqual({ name: 'My colours', colours: ['#112233', '#445566', '#778899'] })
    for (const bad of [{ name: 'Ember' }, { name: 'My colours', colours: ['red', '#445566', '#778899'] }, { name: 'My colours', colours: ['url(x)'] }, { name: 'My colours' }]) expect((await put(bad)).status).toBe(400)
  })

  it('gives a student everything we have about them, and nothing about anyone else', async () => {
    const student = await signIn(app, 'student1')
    const res = await student.get('/api/me/data')
    expect(res.headers['content-disposition']).toContain('attachment')
    expect(res.body.account.email).toBe('student1@example.test')
    expect(res.body.stays[0]).toMatchObject({ pg: { name: 'Test PG Home' }, room: '12' })
    expect(res.text).not.toContain('student2')
  })

  it('deletes the account with every stay and file, and signs out', async () => {
    const student = await signIn(app, 'student3')
    const { body: { id } } = await post(student, '/api/stays', { building: pg.id, movedIn: '2026-12-01' })
    await uploadFile(student, id, PNG, { type: 'agreement' })
    expect((await student.put(`/api/stays/${id}/rent/2026-12`).set('Origin', ORIGIN).send({ rent: 700000, method: 'upi' })).status).toBe(200)
    const user = await User.findOne({ email: 'student3@example.test' })
    expect(files.keys().length).toBeGreaterThan(0)
    expect((await student.delete('/api/me').set('Origin', ORIGIN).send({ sure: true })).status).toBe(200)
    expect(await Promise.all([User.countDocuments({ _id: user._id }), Stay.countDocuments({ student: user._id }), Evidence.countDocuments({ student: user._id }), Payment.countDocuments({ student: user._id })])).toEqual([0, 0, 0, 0])
    expect(files.keys()).toEqual([])
    expect((await student.get('/api/me')).body.user).toBeNull()
  })

  it('needs a clear yes before it deletes an account', async () => {
    const student = await signIn(app, 'student1')
    expect((await student.delete('/api/me').set('Origin', ORIGIN).send({})).status).toBe(400)
    expect((await student.get('/api/me')).body.user).not.toBeNull()
  })
})

describe('deleting one record', () => {
  it('takes everything of it, and nothing of the other one', async () => {
    const student = await signIn(app, 'student50')
    const make = async () => {
      const { body: { id } } = await post(student, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })
      await patch(student, id, { deposit: 1400000, rent: 700000, finished: true })
      const file = (await uploadFile(student, id, PNG, { type: 'rent_payment' })).body.file.id
      await student.put(`/api/stays/${id}/rent/2026-09`).set('Origin', ORIGIN).send({ rent: 700000, method: 'upi', file })
      await student.put(`/api/stays/${id}/leave-on`).set('Origin', ORIGIN).send({ on: '2027-05-31' })
      return { id, key: (await Evidence.findById(file)).key }
    }
    const [wrong, right] = [await make(), await make()]
    const remove = (body) => student.delete(`/api/stays/${wrong.id}`).set('Origin', ORIGIN).send(body)
    expect((await remove({})).status).toBe(400)
    await Case.updateOne({ stay: wrong.id }, { state: 'in_review' })
    expect((await remove({ sure: true })).body.error.code).toBe('locked')
    await Case.updateOne({ stay: wrong.id }, { state: 'active' })
    expect((await remove({ sure: true })).status).toBe(200)
    expect((await student.get('/api/stays')).body.stays.map((s) => s.id)).toEqual([right.id])
    const left = await Promise.all([Case, Payment, Evidence].map((m) => m.countDocuments({ stay: wrong.id })))
    expect(left).toEqual([0, 0, 0])
    expect([files.keys().includes(wrong.key), files.keys().includes(right.key)]).toEqual([false, true])
    expect(await Case.countDocuments({ stay: right.id })).toBe(1)
  })
})
