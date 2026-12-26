import request from 'supertest'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Activity } from '../src/models/Activity.js'
import { Building } from '../src/models/Building.js'
import { Operator } from '../src/models/Operator.js'
import { Suggestion } from '../src/models/Suggestion.js'
import { ORIGIN, post, signIn, testApp, useDb } from './helpers.js'

useDb()

const HEAD = 'name,operator,area,address,type,advertised_rent,rent_date,public_phone,google_place_id,source_url,checked_on,status,walk_minutes'
const line = ({ name, operator = 'Test Homes', area = 'Law Gate', address = '', type = 'boys', rent = 7000, phone = '', place = '', status = 'confirmed', walk = '' }) =>
  [name, operator, area, address, type, rent, rent && '2026-12-01', phone, place, 'https://pg.example.test', '2026-12-20', status, walk].join(',')
const csv = (...rows) => [HEAD, ...rows.map(line)].join('\n')

let app, admin, visitor
beforeAll(async () => {
  app = testApp()
  admin = await signIn(app, 'admin', { staff: true })
  visitor = request(app)
})
beforeEach(() => Promise.all([Building, Operator, Suggestion, Activity].map((m) => m.deleteMany({}))))

const upload = (text, query = '') => admin.post(`/api/staff/pgs/import${query}`).set('Origin', ORIGIN).type('text/csv').send(text)
const names = async (query = '') => (await visitor.get(`/api/pgs${query}`)).body.pgs.map((p) => p.name)

describe('importing a list', () => {
  it('imports nothing when one row is wrong, and reports every error', async () => {
    const res = await upload(csv({ name: 'Test PG 1' }, { name: 'Test PG 2', area: '' }, { name: 'Test PG 3', rent: 'seven thousand' }))
    expect(res.status).toBe(422)
    expect(res.body.error).toEqual({ code: 'csv_invalid', rows: [{ row: 3, field: 'area', problem: 'missing' }, { row: 4, field: 'advertised_rent', problem: 'not_number', value: 'seven thousand' }] })
    expect(await Promise.all([Building.countDocuments(), Operator.countDocuments(), Activity.countDocuments()])).toEqual([0, 0, 0])
  })

  it('undoes everything when the database fails half-way', async () => {
    const original = Building.insertMany
    Building.insertMany = async (docs, options) => { await original.call(Building, docs.slice(0, 1), options); throw new Error('disk full') }
    const res = await upload(csv({ name: 'Test PG 1' }, { name: 'Test PG 2' }))
    Building.insertMany = original
    expect(res.status).toBe(500)
    expect(await Promise.all([Building.countDocuments(), Operator.countDocuments()])).toEqual([0, 0])
  })

  it('saves a good list, shares one operator, and writes down who did it', async () => {
    const res = await upload(csv({ name: 'Test PG 1', address: 'Street 1' }, { name: 'Test PG 2', operator: 'TEST HOMES' }))
    expect(res.body).toEqual({ added: 2 })
    expect(await Operator.countDocuments()).toBe(1)
    expect(await Activity.find().lean()).toMatchObject([{ action: 'imported', detail: '2', role: 'admin' }])
    expect((await Building.findOne({ name: 'Test PG 1' })).sources.get('rent')).toMatchObject({ from: 'https://pg.example.test', checkedOn: '2026-12-20' })
  })

  it('refuses a PG with the same name, area and address, on the list or twice in the file', async () => {
    await upload(csv({ name: 'Test PG 1', address: 'Street 1' }))
    const res = await upload(csv({ name: 'test pg 1', address: 'STREET 1' }, { name: 'Test PG 5', address: 'Street 5' }, { name: 'Test PG 5', address: 'Street 5' }))
    expect(res.body.error.rows).toEqual([
      { row: 2, field: 'name', problem: 'already_listed', value: 'test pg 1' },
      { row: 4, field: 'name', problem: 'already_listed', value: 'Test PG 5' },
    ])
    expect(await Building.countDocuments()).toBe(1)
  })

  it('asks first about the same name with another address, then saves both', async () => {
    await upload(csv({ name: 'Test PG 1', address: 'Street 1' }))
    const second = csv({ name: 'Test PG 1', address: 'Street 2' })
    const res = await upload(second)
    expect(res.status).toBe(409)
    expect(res.body.error).toEqual({ code: 'csv_similar', rows: [{ row: 2, name: 'Test PG 1', like: [{ name: 'Test PG 1', area: 'Law Gate', address: 'Street 1' }] }] })
    expect(await Building.countDocuments()).toBe(1)
    expect((await upload(second, '?confirm=yes')).body).toEqual({ added: 1 })
  })

  it('lets only one of two imports win when both arrive together', async () => {
    const results = await Promise.all([1, 2].map(() => upload(csv({ name: 'Test PG 1', address: 'Street 1' }))))
    expect(results.map((r) => r.status).filter((s) => s === 200)).toHaveLength(1)
    expect(results.every((r) => r.status < 500)).toBe(true)
    expect(await Building.countDocuments()).toBe(1)
  })

  it('refuses anything that is not a CSV file', async () => {
    expect((await post(admin, '/api/staff/pgs/import', { a: 1 })).status).toBe(415)
  })
})

describe('searching without an account', () => {
  beforeEach(() => upload(csv(
    { name: 'Test PG Blue', rent: 9000, walk: 3, phone: '9000000001', place: 'ChIJtest_place-0001' },
    { name: 'Test PG Green', area: 'Green Valley', type: 'girls', rent: 6500, walk: 12 },
    { name: 'Test PG Mixed', type: 'co-living', rent: '', walk: 5, status: 'needs_checking' },
    { name: 'Test PG Shut', rent: 5000, status: 'possibly_closed' },
    { name: 'Test PG Secret', status: 'hidden' },
  ), '?confirm=yes'))

  it('lists every PG except hidden ones, shortest walk or lowest rent first, unknown last', async () => {
    expect(await names()).toEqual(['Test PG Blue', 'Test PG Mixed', 'Test PG Green', 'Test PG Shut'])
    expect(await names('?sort=walk')).toEqual(await names())
    expect(await names('?sort=cost')).toEqual(['Test PG Shut', 'Test PG Green', 'Test PG Blue', 'Test PG Mixed'])
  })

  it('filters by name, area, who it is for and cost', async () => {
    expect(await names('?q=GREEN')).toEqual(['Test PG Green'])
    expect(await names('?q=blue%20gate')).toEqual(['Test PG Blue'])
    expect(await names('?area=Green%20Valley')).toEqual(['Test PG Green'])
    expect(await names('?who=girls')).toEqual(['Test PG Mixed', 'Test PG Green'])
    expect(await names('?who=boys&max=8000')).toEqual(['Test PG Shut'])
    expect(await names('?q=.*')).toHaveLength(4)
    expect(await names('?q=nothing')).toEqual([])
  })

  it('still shows a PG to boys and to girls while nobody knows who it is for', async () => {
    await upload(csv({ name: 'Test PG Open', type: '', walk: 1 }))
    expect(await names('?who=girls')).toEqual(['Test PG Open', 'Test PG Mixed', 'Test PG Green'])
    expect(await names('?who=boys')).toEqual(['Test PG Open', 'Test PG Blue', 'Test PG Mixed', 'Test PG Shut'])
    expect((await visitor.get('/api/pgs')).body.pgs[0]).not.toHaveProperty('type')
  })

  it('says the address on the page of a PG', async () => {
    await Building.updateOne({ name: 'Test PG Blue' }, { address: 'Test Street 1' })
    const { id } = await Building.findOne({ name: 'Test PG Blue' })
    expect((await visitor.get(`/api/pgs/${id}`)).body.pg).toMatchObject({ address: 'Test Street 1' })
  })

  it('refuses filters it does not know', async () => {
    for (const q of ['?area=Mars', '?max=abc', '?area[$ne]=x', '?q[$regex]=.*']) expect((await visitor.get(`/api/pgs${q}`)).status).toBe(400)
  })

  it('never sends phone numbers, place IDs or sources, and hides hidden PGs', async () => {
    const all = await Building.find()
    const texts = [JSON.stringify((await visitor.get('/api/pgs')).body)]
    for (const { id, status } of all) {
      const res = await visitor.get(`/api/pgs/${id}`)
      expect(res.status).toBe(status === 'hidden' ? 404 : 200)
      texts.push(res.text)
    }
    for (const text of texts) expect(text).not.toMatch(/9000000001|ChIJ|pg\.example|Secret|matchKey|payees/)
  })

  it('sends the list with these public facts, and nothing else', async () => {
    await Building.updateOne({ name: 'Test PG Blue' }, { gateCloses: '10 pm', meals: 'Test meals', deposit: 900000, earlierNames: ['Test PG Before'] })
    const pg = (await visitor.get('/api/pgs')).body.pgs.find((p) => p.name === 'Test PG Blue')
    expect(pg).toEqual({ id: expect.any(String), name: 'Test PG Blue', area: 'Law Gate', type: 'boys', status: 'confirmed', walkMinutes: 3, rent: 900000, gateCloses: '10 pm' })
  })

  it('answers calmly to an address that leads nowhere', async () => {
    for (const id of ['1', 'x'.repeat(24), '0123456789abcdef01234567', '%00']) expect((await visitor.get(`/api/pgs/${id}`)).status).toBe(404)
  })
})

describe('the list for staff', () => {
  const details = { name: 'Test PG New', area: 'Law Gate', type: 'boys', operator: 'Other Homes', rent: 750000, rentDate: '2026-12-10' }
  let id
  beforeEach(async () => {
    await upload(csv({ name: 'Test PG Old', phone: '9000000001', address: 'Street 1' }))
    id = (await Building.findOne()).id
  })
  const save = (change = {}, d = {}) => admin.put(`/api/staff/pgs/${id}`).set('Origin', ORIGIN).send({ details: { ...details, ...d }, from: 'Visited in person', checkedOn: '2026-12-23', ...change })

  it('keeps the old name, the new source, and clears what was left out', async () => {
    expect((await save()).status).toBe(200)
    const pg = await Building.findById(id).populate('operator')
    expect(pg).toMatchObject({ name: 'Test PG New', rent: 750000, phone: undefined, operator: { name: 'Other Homes' } })
    expect([...pg.earlierNames]).toEqual(['Test PG Old'])
    expect(pg.sources.get('rent')).toMatchObject({ from: 'Visited in person', checkedOn: '2026-12-23' })
    expect(pg.sources.has('phone')).toBe(false)
    expect((await admin.get('/api/staff/pgs')).body.pgs[0]).toMatchObject({ checkedOn: '2026-12-23', operator: 'Other Homes' })
    expect(await names('?q=old')).toEqual(['Test PG New'])
  })

  it('refuses Google as a source, unknown fields, half a rent and future dates', async () => {
    for (const res of [save({ from: 'https://maps.app.goo.gl/x' }), save({ from: 'Google Maps' }), save({}, { googleRating: 4 }), save({}, { rentDate: undefined }), save({ checkedOn: '2099-01-01' })]) {
      expect((await res).status).toBe(400)
    }
    expect((await Building.findById(id)).name).toBe('Test PG Old')
  })

  it('saves a PG without saying who it is for', async () => {
    expect((await save({}, { type: undefined })).status).toBe(200)
    expect((await Building.findById(id)).type).toBeUndefined()
  })

  it('changes the status, and logs it', async () => {
    await admin.put(`/api/staff/pgs/${id}/status`).set('Origin', ORIGIN).send({ status: 'hidden' })
    expect(await names()).toEqual([])
    expect(await Activity.findOne({ action: 'changed_status' }).lean()).toMatchObject({ about: 'Test PG Old', detail: 'hidden' })
  })

  it('stores nothing from Google but the place ID', () => {
    expect(Object.keys(Building.schema.paths).filter((p) => /google|review|photo|star|map/i.test(p))).toEqual(['googlePlaceId'])
    expect(() => new Building({ googleRating: 4.5 })).toThrow()
  })
})

describe('suggesting a missing PG', () => {
  const body = { name: 'Test PG Lost', area: 'other', type: 'girls', landmark: 'Test Shop', howKnown: 'visited' }

  it('needs an account', async () => {
    expect((await post(visitor, '/api/suggestions', body)).status).toBe(401)
    expect(await Suggestion.countDocuments()).toBe(0)
  })

  it('reaches the admin, who adds it as "needs checking"', async () => {
    const student = await signIn(app, 'student1')
    expect((await post(student, '/api/suggestions', body)).status).toBe(201)
    const [waiting] = (await admin.get('/api/staff/suggestions')).body.suggestions
    expect(waiting).toMatchObject({ name: 'Test PG Lost', similar: [] })
    expect(JSON.stringify(waiting)).not.toContain('student1')
    expect(await names()).toEqual([])
    expect((await post(admin, `/api/staff/suggestions/${waiting.id}/add`, { area: 'Law Gate' })).status).toBe(200)
    expect((await visitor.get('/api/pgs')).body.pgs).toMatchObject([{ name: 'Test PG Lost', status: 'needs_checking', type: 'girls' }])
    expect((await post(admin, `/api/staff/suggestions/${waiting.id}/add`, { area: 'Law Gate' })).status).toBe(404)
  })

  it('can leave open who the PG is for', async () => {
    const student = await signIn(app, 'student1')
    expect((await post(student, '/api/suggestions', { ...body, type: '' })).status).toBe(201)
    const { id } = await Suggestion.findOne()
    expect((await post(admin, `/api/staff/suggestions/${id}/add`, { area: 'Law Gate' })).status).toBe(200)
    expect((await Building.findOne()).toObject()).not.toHaveProperty('type')
  })

  it('can be declined with a reason', async () => {
    const student = await signIn(app, 'student1')
    await post(student, '/api/suggestions', body)
    const { id } = await Suggestion.findOne()
    expect((await post(admin, `/api/staff/suggestions/${id}/decline`, {})).status).toBe(400)
    expect((await post(admin, `/api/staff/suggestions/${id}/decline`, { reason: 'Not a PG' })).status).toBe(200)
    expect(await Activity.findOne().lean()).toMatchObject({ action: 'declined_suggestion', reason: 'Not a PG' })
  })

  it('stops one person who sends too many, and nobody else', async () => {
    const [a, b] = await Promise.all([signIn(app, 'student2'), signIn(app, 'student3')])
    for (let i = 0; i < 10; i++) expect((await post(a, '/api/suggestions', body)).status).toBe(201)
    expect((await post(a, '/api/suggestions', body)).status).toBe(429)
    expect((await post(b, '/api/suggestions', body)).status).toBe(201)
  })
})
