import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Case } from '../src/models/Case.js'
import { Job } from '../src/models/Job.js'
import { runReminders } from '../src/services/reminders.js'
import { ORIGIN, addPg, post, signIn, testApp, testEnv, useDb } from './helpers.js'

useDb()

let clock = Date.parse('2027-07-01T06:00:00Z')
const now = () => clock
const env = testEnv()
let app, student, stay, sent, email
beforeAll(async () => {
  app = testApp({ now })
  student = await signIn(app, 'student1')
  stay = (await post(student, '/api/stays', { building: (await addPg({ name: 'Test PG Mail' })).id, movedIn: '2026-08-04' })).body.id
  await student.patch(`/api/stays/${stay}`).set('Origin', ORIGIN).send({ deposit: 1400000, finished: true })
  await student.put(`/api/stays/${stay}/moved-out`).set('Origin', ORIGIN).send({ on: '2027-05-31' })
})
beforeEach(async () => { sent = []; email = { send: async (m) => { sent.push(m) } }; await Job.deleteMany({}); clock = Date.parse('2027-07-01T06:00:00Z') })
const run = () => runReminders({ env, email, now })

describe('reminder emails', () => {
  it('are sent once, even when the job runs twice, one after the other or together', async () => {
    await run(); await run()
    // The run also looks back two days, so the reminder for the due day is there as well.
    expect(sent.map((m) => m.key).sort()).toEqual([`${stay}:refund_late:2027-07-01`, `${stay}:refund_today:2027-06-30`])
    await Job.deleteMany({}); sent.length = 0
    await Promise.all([run(), run(), run()])
    expect(sent).toHaveLength(2)
    expect(await Job.countDocuments({ status: 'sent' })).toBe(2)
  })

  it('say what to do, link to the site, and keep amounts out of the inbox', async () => {
    await run()
    const mail = sent.find((m) => m.key.includes('refund_late'))
    expect(mail).toMatchObject({ to: 'student1@example.test', subject: expect.stringContaining('Test PG Mail') })
    // Straight to the record it is about: a student can have more than one.
    expect(mail.text).toContain(`${env.APP_URL}/me?stay=${stay}\n`)
    expect(mail.text).toContain('Settings')
    expect(mail.text).not.toMatch(/14,000|\{\{/)
  })

  it('are tried again after a failure, and not for ever', async () => {
    let fails = 0
    email.send = async () => { fails++; throw new Error('mail server down') }
    for (let i = 0; i < 8; i++) await run()
    expect(fails).toBe(10)
    expect(await Job.countDocuments({ status: 'failed' })).toBe(2)
    expect((await Job.findOne()).lastError).toBe('mail server down')
  })

  it('about the two-year limit still come after the case was sent, as long as money is owed', async () => {
    clock = Date.parse('2028-12-30T06:00:00Z')
    for (const state of ['not_refunded', 'counted']) {
      await Job.deleteMany({}); sent.length = 0
      await Case.updateOne({ stay }, { state })
      await run()
      expect([state, sent.map((m) => m.key)]).toEqual([state, [`${stay}:limit:2028-12-30`]])
    }
    await Case.updateOne({ stay }, { refunds: [{ amount: 1400000, on: '2028-01-01' }] })
    await Job.deleteMany({}); sent.length = 0
    await run()
    expect(sent).toEqual([])
    await Case.updateOne({ stay }, { state: 'refund_due', refunds: [] })
  })

  it('stop when the student switches them off', async () => {
    await student.put('/api/me/settings').set('Origin', ORIGIN).send({ reminders: { rent: true, notice: true, refund: false } })
    await run()
    expect(sent).toEqual([])
    await student.put('/api/me/settings').set('Origin', ORIGIN).send({ reminders: { rent: true, notice: true, refund: true } })
  })

  it('go back two days after the server was away, but no further', async () => {
    clock = Date.parse('2027-07-03T06:00:00Z')
    await run()
    expect(sent.map((m) => m.key)).toEqual([`${stay}:refund_late:2027-07-01`])
    await Job.deleteMany({}); sent.length = 0
    clock = Date.parse('2027-07-04T06:00:00Z')
    await run()
    expect(sent).toEqual([])
  })
})
