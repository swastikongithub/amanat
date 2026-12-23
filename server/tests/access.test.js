import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { adminRoutes } from '../src/routes/staff.js'
import { User } from '../src/models/User.js'
import { RULES } from '../src/config/rules.js'
import { ORIGIN, cookieOf, signIn, testApp, useDb } from './helpers.js'

useDb()

// Read from the router itself, so a route that is added later is tested without anyone remembering to.
const adminAddresses = () => adminRoutes({}).stack.filter((l) => l.route).flatMap(({ route }) =>
  Object.keys(route.methods).map((method) => [method, `/api/staff${route.path.replace(':type', 'notice').replace(':language', 'en').replace(/:\w+/g, '0123456789abcdef01234567')}`]))

const call = (agent, [method, path]) => agent[method](path).set('Origin', ORIGIN).send(method === 'get' ? undefined : {})

describe('staff routes', () => {
  let app
  beforeAll(() => { app = testApp() })

  it('exist, so the checks below mean something', () => {
    expect(adminAddresses().length).toBeGreaterThan(0)
  })

  it('refuse a visitor on every route', async () => {
    for (const address of adminAddresses()) expect([address, (await call(request(app), address)).status]).toEqual([address, 401])
  })

  it('refuse a student on every route', async () => {
    const student = await signIn(app, 'student1')
    for (const address of adminAddresses()) expect([address, (await call(student, address)).status]).toEqual([address, 403])
  })

  it('refuse a reviewer on every admin route', async () => {
    const reviewer = await signIn(app, 'reviewer', { staff: true })
    for (const address of adminAddresses()) expect([address, (await call(reviewer, address)).status]).toEqual([address, 403])
  })

  it('refuse an admin who signed in on the public site only', async () => {
    const admin = await signIn(app, 'admin')
    for (const address of adminAddresses()) expect([address, (await call(admin, address)).status]).toEqual([address, 403])
  })

  it('refuse a student who changed their own role in the database', async () => {
    const student = await signIn(app, 'student2')
    await User.updateOne({ email: 'student2@example.test' }, { role: 'admin' })
    expect((await call(student, adminAddresses()[0])).status).toBe(403)
  })

  it('open for an admin, and close at once when the email leaves the list', async () => {
    const admin = await signIn(app, 'admin', { staff: true })
    expect((await admin.get('/api/staff/pgs')).status).toBe(200)
    const without = testApp({ env: { ADMIN_EMAILS: '' } })
    const cookie = cookieOf(admin)
    expect((await request(app).get('/api/staff/pgs').set('Cookie', cookie)).status).toBe(200)
    expect((await request(without).get('/api/staff/pgs').set('Cookie', cookie)).status).toBe(403)
  })

  it('end after the staff hours, while the public sign-in goes on', async () => {
    const admin = await signIn(app, 'admin', { staff: true })
    const later = Date.now() + RULES.staffSessionMs + 1000
    const app2 = testApp({ now: () => later })
    const cookie = cookieOf(admin)
    expect((await request(app2).get('/api/staff/pgs').set('Cookie', cookie)).status).toBe(401)
  })
})
