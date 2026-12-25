import { Agent } from 'node:http'
import request from 'supertest'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { Case } from '../src/models/Case.js'
import { OwnerClaim } from '../src/models/OwnerClaim.js'
import { Stay } from '../src/models/Stay.js'
import { User } from '../src/models/User.js'
import { authRoutes } from '../src/routes/auth.js'
import { checkRoutes } from '../src/routes/check.js'
import { meRoutes } from '../src/routes/me.js'
import { operatorRoutes } from '../src/routes/operators.js'
import { ownerRoutes } from '../src/routes/owner.js'
import { pgRoutes } from '../src/routes/pgs.js'
import { reviewRoutes } from '../src/routes/reviews.js'
import { adminRoutes } from '../src/routes/staff.js'
import { stayRoutes } from '../src/routes/stays.js'
import { suggestionRoutes } from '../src/routes/suggestions.js'
import { ORIGIN, PNG, addPg, post, signIn, testApp, uploadFile, useDb } from './helpers.js'
import { addRecord } from '../scripts/records.js'

useDb()

const none = new Proxy({}, { get: () => ({}) })
const deps = { env: { PUBLIC_RATINGS: true, ALLOW_DEV_SIGNIN: false }, limits: none, now: Date.now }
// Every address, read from the routers themselves.
const ROUTERS = [['/auth', authRoutes], ['', reviewRoutes], ['/me', meRoutes], ['/pgs', pgRoutes], ['/operators', operatorRoutes], ['/stays', stayRoutes], ['/owner', ownerRoutes], ['/suggestions', suggestionRoutes], ['/staff/check', checkRoutes], ['/staff', adminRoutes]]
const addresses = ROUTERS.flatMap(([at, make]) => make(deps).stack.filter((l) => l.route).flatMap(({ route }) => Object.keys(route.methods).map((m) => [m, `/api${at}${route.path}`.replace(/\/$/, '')])))
// These end the session or the account, so they come last and alone.
const ENDS = /signout|^delete \/api\/me$/

const deep = Array.from({ length: 40 }).reduce((x) => ({ a: x }), 1)
const BODIES = [undefined, {}, [], null, 'x', { $where: '1' }, { on: '2027-02-30', amount: -1, cuts: 'x', file: { $ne: null } }, { decision: 'counted', reason: { $gt: '' } }, { text: '\u0000'.repeat(30), scores: [1, 2, 3, 4, 1e99], when: 'now' }, deep]

// Kept connections. A new one for each request took a quarter of all the network ports of a Windows computer, for a minute or more.
const connections = new Agent({ keepAlive: true })
let app, people, ids
beforeAll(async () => {
  app = testApp({ env: { PUBLIC_RATINGS: 'true' } }).listen(0, '127.0.0.1')
  const pg = await addPg()
  const student = await signIn(app, 'student1')
  const stay = (await post(student, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })).body.id
  const file = (await uploadFile(student, stay, PNG, { type: 'agreement' })).body.file.id
  const upload = (await post(student, `/api/stays/${stay}/uploads`, { type: 'agreement', size: 100 })).body.id
  await student.patch(`/api/stays/${stay}`).set('Origin', ORIGIN).send({ deposit: 1400000, finished: true })
  await student.put(`/api/stays/${stay}/moved-out`).set('Origin', ORIGIN).send({ on: '2026-09-04' })
  await post(student, `/api/stays/${stay}/refunds`, { amount: 100000, on: '2026-09-20' })
  await post(student, `/api/stays/${stay}/case`, { true: true })
  const { review } = await addRecord({ building: pg._id, review: {} })
  const owner = await signIn(app, 'owner1')
  await OwnerClaim.create({ user: (await User.findOne({ email: 'owner1@example.test' }))._id, building: pg._id, name: 'Test', role: 'owner', status: 'verified', sentAt: new Date() })
  await Stay.updateOne({ _id: stay }, { ownerAsk: { at: new Date() } })
  const admin = await signIn(app, 'admin', { staff: true })
  const doc = await Case.findOne({ stay })
  await post(admin, `/api/staff/check/cases/${doc.id}/declare`, { free: true })
  people = { visitor: request(app), student, owner, admin }
  ids = { stay, file, upload, review: review.id, case: doc.id, id: pg.id, pg: pg.id, claim: (await OwnerClaim.findOne()).id, month: '2026-08', area: 'wall', refund: doc.refunds[0].id, message: 'demand', type: 'demand', language: 'en', words: pg.id, answer: pg.id }
})

afterAll(() => { connections.destroy(); app.close() })

it('knows every address', () => expect(addresses.length).toBeGreaterThan(75))

it.each(['visitor', 'student', 'owner', 'admin'])('never breaks, whatever the %s sends to any address', async (who) => {
  const agent = people[who]
  const broken = []
  await Promise.all(addresses.filter((a) => !ENDS.test(a.join(' '))).map(async ([method, path]) => {
    const good = path.replace(/:(\w+)/g, (_, k) => ids[k] ?? 'unknown')
    const wrong = [path.replace(/:\w+/g, 'x'), path.replace(/:\w+/g, '%00'), path.replace(/:\w+/g, 'f'.repeat(24)), `${good}?q[]=1&max=NaN&sort=x&before=x&at=-1&include=x&language=xx`]
    // Reading sends no body, so once is enough. The same ten times made ten PDFs, each with a browser of its own.
    const tries = [...wrong.map((p) => [p, {}]), ...(method === 'get' ? [[good]] : BODIES.map((b) => [good, b]))]
    for (const [address, body] of tries) {
      const call = agent[method](address).agent(connections).set('Origin', ORIGIN)
      const res = await (method === 'get' ? call : typeof body === 'string' ? call.type('json').send(body) : call.send(body))
      if (res.status >= 500) broken.push([who, method, address, JSON.stringify(body)?.slice(0, 60), res.status])
    }
  }))
  expect(broken).toEqual([])
}, 30_000)
