import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { Building } from '../src/models/Building.js'
import { Evidence } from '../src/models/Evidence.js'
import { Stay } from '../src/models/Stay.js'
import { Upload } from '../src/models/Upload.js'
import { stayRoutes } from '../src/routes/stays.js'
import { ORIGIN, PNG, addPg, post, signIn, testApp, uploadFile, useDb } from './helpers.js'

useDb()

let app, a, b, stay, file, upload
beforeAll(async () => {
  app = testApp({ env: { PUBLIC_RATINGS: 'true' } });
  [a, b] = await Promise.all([signIn(app, 'student1'), signIn(app, 'student2')])
  const pg = await addPg()
  stay = (await post(a, '/api/stays', { building: pg.id, movedIn: '2026-12-01' })).body.id
  file = (await uploadFile(a, stay, PNG, { type: 'agreement' })).body.file.id
  upload = (await post(a, `/api/stays/${stay}/uploads`, { type: 'agreement', size: 100 })).body.id
})

// Read from the router itself, so a route that is added later is tested without anyone remembering to.
const addresses = () => stayRoutes({ env: { PUBLIC_RATINGS: true }, limits: { uploads: {}, pdfs: {} } }).stack.filter((l) => l.route).flatMap(({ route }) =>
  Object.keys(route.methods).map((method) => [method, `/api/stays${route.path}`]))
const ownIds = () => ({ stay, file, upload, month: '2026-12', area: 'wall', refund: '0123456789abcdef01234567', message: 'notice' })
const fill = (path, ids) => path.replace(/:(\w+)/g, (_, name) => ids[name] ?? (() => { throw new Error(`no test ID for ${name}`) })())
const call = (agent, method, path) => agent[method](path).set('Origin', ORIGIN).send(method === 'get' ? undefined : {})

describe("student A's record", () => {
  it('has routes to test', () => {
    expect(addresses().filter(([, path]) => path.includes(':stay')).length).toBeGreaterThan(3)
  })

  it('is closed to a visitor on every route', async () => {
    for (const [method, path] of addresses()) {
      expect([method, path, (await call(request(app), method, fill(path, ownIds()))).status]).toEqual([method, path, 401])
    }
  })

  it('looks like it does not exist to student B, on every route', async () => {
    const before = JSON.stringify([await Stay.find().lean(), await Evidence.find().lean(), await Upload.find().lean()])
    for (const [method, path] of addresses().filter(([, p]) => p.includes(':'))) {
      const res = await call(b, method, fill(path, ownIds()))
      expect([method, path, res.status]).toEqual([method, path, 404])
      // The answer is the same as for an ID that was never used, so B learns nothing by guessing.
      const guess = await call(b, method, fill(path, { stay: '0123456789abcdef01234567', file: '0123456789abcdef01234567', upload: '0123456789abcdef01234567', month: '2026-12', area: 'wall', refund: '0123456789abcdef01234567', message: 'notice' }))
      expect(res.text).toBe(guess.text)
    }
    expect(JSON.stringify([await Stay.find().lean(), await Evidence.find().lean(), await Upload.find().lean()])).toBe(before)
  })

  it("cannot be reached by mixing B's own stay with A's file", async () => {
    const pg = await Building.findOne()
    const mine = (await post(b, '/api/stays', { building: pg.id, movedIn: '2026-12-01' })).body.id
    for (const [method, path] of addresses().filter(([, p]) => /:(file|upload)/.test(p))) {
      expect([method, path, (await call(b, method, fill(path, { stay: mine, file, upload }))).status]).toEqual([method, path, 404])
    }
  })

  it('is not in B’s list, and B cannot pass it on to another student', async () => {
    expect(JSON.stringify((await b.get('/api/stays')).body)).not.toContain(stay)
    for (const body of [{ student: '0123456789abcdef01234567' }, { verification: { status: 'verified' } }, { createdAt: '2020-01-01' }]) {
      expect((await a.patch(`/api/stays/${stay}`).set('Origin', ORIGIN).send(body)).status).toBe(400)
    }
  })

  it('is closed to staff who only have a staff sign-in', async () => {
    const admin = await signIn(app, 'admin', { staff: true })
    expect((await admin.get(`/api/stays/${stay}`)).status).toBe(401)
  })
})
