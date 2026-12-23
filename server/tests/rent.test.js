import { beforeAll, describe, expect, it } from 'vitest'
import { Payment } from '../src/models/Payment.js'
import { ORIGIN, PNG, addPg, post, signIn, testApp, uploadFile, useDb } from './helpers.js'

useDb()

const now = Date.parse('2026-12-24T06:00:00Z')
let app, pg, a, b, stayA, stayB
const save = (agent, stay, month, body) => agent.put(`/api/stays/${stay}/rent/${month}`).set('Origin', ORIGIN).send({ rent: 700000, method: 'upi', ...body })
const months = async (agent, stay) => (await agent.get(`/api/stays/${stay}`)).body.stay.payments
beforeAll(async () => {
  app = testApp({ now: () => now })
  pg = await addPg();
  [a, b] = await Promise.all([signIn(app, 'student1'), signIn(app, 'student2')])
  stayA = (await post(a, '/api/stays', { building: pg.id, movedIn: '2026-08-20' })).body.id
  stayB = (await post(b, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })).body.id
})

describe('saving rent', () => {
  it('keeps one entry for each month, and shows the newest first', async () => {
    const file = (await uploadFile(a, stayA, PNG, { type: 'rent_payment' })).body.file.id
    expect((await save(a, stayA, '2026-11', { electricity: 62000, other: 23000, transactionId: 't 2611-0001', payee: 'test@upi', paidOn: '2026-11-02', file })).status).toBe(200)
    await save(a, stayA, '2026-10')
    await save(a, stayA, '2026-11', { electricity: 50000, transactionId: 'T26110001', file })
    const list = await months(a, stayA)
    expect(list.map((p) => [p.month, p.total])).toEqual([['2026-11', 750000], ['2026-10', 700000]])
    expect(list[0]).toMatchObject({ transactionId: 'T26110001', file, method: 'upi' })
    expect(list[0].payee).toBeUndefined()
  })

  it('refuses a month before moving in, a month ahead, and amounts that make no sense', async () => {
    for (const month of ['2026-07', '2027-01', '2026-13', 'soon']) expect([month, (await save(a, stayA, month)).status]).toEqual([month, month === 'soon' || month === '2026-13' ? 404 : 400])
    for (const body of [{ rent: 0 }, { rent: 1.5 }, { electricity: -1 }, { method: 'gold' }, { paidOn: '2099-01-01' }, { transactionId: '12' }, { total: 1 }, { checked: true }]) {
      expect([body, (await save(a, stayA, '2026-12', body)).status]).toEqual([body, 400])
    }
  })

  it('takes a file only from the same stay', async () => {
    const other = (await uploadFile(b, stayB, PNG, { type: 'rent_payment' })).body.file.id
    expect((await save(a, stayA, '2026-12', { file: other })).status).toBe(400)
  })

  it('can delete a month', async () => {
    await save(a, stayA, '2026-09')
    expect((await a.delete(`/api/stays/${stayA}/rent/2026-09`).set('Origin', ORIGIN)).status).toBe(200)
    expect((await months(a, stayA)).map((p) => p.month)).not.toContain('2026-09')
    expect((await a.delete(`/api/stays/${stayA}/rent/2026-09`).set('Origin', ORIGIN)).status).toBe(404)
  })
})

describe('a transaction ID', () => {
  it('that is used in another stay is refused, however it is typed', async () => {
    expect((await save(a, stayA, '2026-12', { transactionId: 'UPI-900 111', payee: 'test@upi' })).status).toBe(200)
    for (const change of [{ transactionId: 'upi900111', payee: 'TEST@upi' }, { transactionId: 'UPI 900-111' }]) {
      const res = await save(b, stayB, '2026-12', change)
      expect([res.status, res.body.error.code]).toEqual([409, 'transaction_used'])
    }
    expect(await months(b, stayB)).toEqual([])
  })

  it('cannot stand for two months of the same stay either', async () => {
    expect((await save(a, stayA, '2026-10', { transactionId: 'UPI900111' })).status).toBe(409)
    expect((await save(a, stayA, '2026-12', { transactionId: 'UPI900111', rent: 710000 })).status).toBe(200)
  })

  it('is safe when two people send it at the same moment', async () => {
    const results = await Promise.all([save(a, stayA, '2026-09', { transactionId: 'RACE0001', payee: 'x@upi' }), save(b, stayB, '2026-09', { transactionId: 'RACE0001', payee: 'x@upi' })])
    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    expect(await Payment.countDocuments({ transactionId: 'RACE0001' })).toBe(1)
  })

  it('does not tell whose it is', async () => {
    const res = await save(b, stayB, '2026-12', { transactionId: 'UPI900111' })
    expect(res.text).toBe(JSON.stringify({ error: { code: 'transaction_used' } }))
  })
})
