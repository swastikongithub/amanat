import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { Case } from '../src/models/Case.js'
import { OwnerWords } from '../src/models/OwnerWords.js'
import { RatingSnapshot } from '../src/models/RatingSnapshot.js'
import { Stay } from '../src/models/Stay.js'
import { ReviewVote, StudentReview } from '../src/models/StudentReview.js'
import { purge } from '../src/services/files.js'
import { publishMonth } from '../src/services/publish.js'
import { ORIGIN, addPg, memoryStore, post, signIn, testApp, useDb } from './helpers.js'
import { addRecord } from '../scripts/records.js'

useDb()

let clock = Date.parse('2027-07-10T06:00:00Z')
const files = memoryStore()
let app, visitor, checker, count = 0
beforeAll(async () => { app = testApp({ env: { PUBLIC_RATINGS: 'true' }, now: () => clock, files }); visitor = request(app); checker = await signIn(app, 'reviewer', { staff: true }) })

const words = { scores: [3, 4, 4, 4, 5], text: 'Rooms are fine. Dinner repeats every three days.', when: 'after' }
async function newStay({ proven = false, left = true } = {}) {
  const student = await signIn(app, `student${300 + ++count}`)
  const pg = await addPg({ name: `Test PG R${count}` })
  const stay = (await post(student, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })).body.id
  const call = (method, path, body) => student[method](`/api/stays/${stay}${path}`).set('Origin', ORIGIN).send(body)
  await call('patch', '', { deposit: 1400000, finished: true })
  if (left) await call('put', '/moved-out', { on: '2027-05-31' })
  if (proven) await Stay.updateOne({ _id: stay }, { verification: { status: 'proven', route: 'B' } })
  return { student, pg, stay, call, id: async () => (await StudentReview.findOne({ stay })).id }
}
const check = (method, path, body) => checker[method](`/api/staff/check/reviews/${path}`).set('Origin', ORIGIN).send(body)
const pass = async (s) => { const id = await s.id(); await check('post', `${id}/declare`, { free: true }); return check('post', `${id}/decide`, { decision: 'passed', reason: 'Proof matches the review.' }) }
const shown = async ({ pg }, agent = visitor) => (await agent.get(`/api/pgs/${pg.id}`)).body.pg.reviews

describe('who can publish a review', () => {
  it('not a student whose stay is not proven, whatever the checker says', async () => {
    const s = await newStay()
    expect((await s.call('post', '/review', words)).status).toBe(201)
    expect((await Stay.findById(s.stay)).verification.status).toBe('asked')
    expect((await pass(s)).body.error.code).toBe('stay_not_proven')
    expect(await shown(s)).toEqual({ count: 0, list: [] })
  })

  it('a student with a proven stay, once a checker passed it', async () => {
    const s = await newStay({ proven: true })
    await s.call('post', '/review', words)
    expect((await shown(s)).list).toEqual([])
    expect((await pass(s)).status).toBe(200)
    expect((await shown(s)).list).toEqual([{ id: await s.id(), average: 4, text: words.text, months: 10, left: '2027', proof: expect.any(Array), helpful: 0, voted: false }])
  })

  it('nobody twice for the same stay', async () => {
    const s = await newStay({ proven: true })
    await s.call('post', '/review', words)
    const again = await s.call('post', '/review', words)
    expect([again.status, again.body.error.code]).toEqual([409, 'one_per_stay'])
    expect((await Promise.all([1, 2].map(async () => { const x = await newStay({ proven: true }); return Promise.all([x.call('post', '/review', words), x.call('post', '/review', words)]) }))).map((r) => r.map((x) => x.status).sort())).toEqual([[201, 409], [201, 409]])
  })

  it('and not with missing stars, or words that are too short or too long', async () => {
    const s = await newStay({ proven: true })
    for (const bad of [{ scores: [3, 4, 4, 4] }, { scores: [0, 4, 4, 4, 4] }, { scores: [6, 4, 4, 4, 4] }, { text: 'Too short' }, { text: 'x'.repeat(601) }, { when: 'never' }]) {
      expect([bad, (await s.call('post', '/review', { ...words, ...bad })).status]).toEqual([bad, 400])
    }
  })
})

describe('a review that waits for moving out', () => {
  it('is in no public answer until then, and appears by itself afterwards', async () => {
    const s = await newStay({ proven: true, left: false })
    await s.call('post', '/review', words); await pass(s)
    const id = await s.id()
    for (const path of [`/api/pgs/${s.pg.id}`, '/api/pgs']) expect((await visitor.get(path)).text).not.toContain('Dinner repeats')
    expect((await visitor.post(`/api/reviews/${id}/report`).set('Origin', ORIGIN).send({ reason: 'It names a person.' })).status).toBe(404)
    expect((await s.student.get('/api/me/reviews')).body.reviews).toMatchObject([{ status: 'passed', live: false, text: words.text }])
    await s.call('put', '/moved-out', { on: '2027-07-01' })
    expect((await shown(s)).list).toHaveLength(1)
  })

  it('can be published earlier, and hidden again', async () => {
    const s = await newStay({ proven: true, left: false })
    await s.call('post', '/review', words); await pass(s)
    await s.call('put', '/review/when', { when: 'now' })
    const [now] = (await shown(s)).list
    expect(now.text).toBe(words.text)
    // Still living there: no length of stay and no year.
    expect(now).not.toHaveProperty('months')
    expect(now).not.toHaveProperty('left')
    await s.call('put', '/review/when', { when: 'after' })
    expect((await shown(s)).list).toEqual([])
  })
})

describe('changing and taking down', () => {
  it('an edit is checked again, and is not public before that', async () => {
    const s = await newStay({ proven: true })
    await s.call('post', '/review', words); await pass(s)
    await s.call('put', '/review', { ...words, text: 'I changed my mind about the food here.' })
    expect((await shown(s)).list).toEqual([])
    await pass(s)
    expect((await shown(s)).list[0].text).toContain('changed my mind')
  })

  it('a waiting review that comes back is checked, also when the student took back their case meanwhile', async () => {
    const s = await newStay()
    const status = async () => (await Stay.findById(s.stay)).verification.status
    await s.call('post', '/review', words)
    await s.call('delete', '/review')
    await Stay.updateOne({ _id: s.stay }, { verification: { status: 'none' } })
    expect((await s.call('post', '/review/restore')).status).toBe(200)
    expect(await status()).toBe('asked')
    // What a checker refused is asked again only when the student says so.
    await s.call('delete', '/review')
    await Stay.updateOne({ _id: s.stay }, { verification: { status: 'refused' } })
    await s.call('post', '/review/restore')
    expect(await status()).toBe('refused')
  })

  it('deleting a waiting review ends the check of the stay, unless a case waits for the same proof', async () => {
    const s = await newStay()
    const status = async () => (await Stay.findById(s.stay)).verification.status
    await s.call('post', '/review', words)
    await checker.post(`/api/staff/check/stays/${s.stay}/declare`).set('Origin', ORIGIN).send({ free: true })
    expect([await status(), (await checker.get(`/api/staff/check/stays/${s.stay}`)).status]).toEqual(['asked', 200])
    await s.call('delete', '/review')
    // Nobody opens the papers of this student any more.
    expect([await status(), (await checker.get(`/api/staff/check/stays/${s.stay}`)).status]).toEqual(['none', 404])
    await s.call('post', '/review/restore')
    expect(await status()).toBe('asked')
    // What a checker decided already stays.
    for (const decided of ['proven', 'refused']) {
      await Stay.updateOne({ _id: s.stay }, { verification: { status: decided } })
      await s.call('delete', '/review')
      expect(await status()).toBe(decided)
      await s.call('post', '/review/restore')
    }
    // A case that was sent still needs it.
    await Stay.updateOne({ _id: s.stay }, { verification: { status: 'asked', askedAt: new Date(clock) } })
    await Case.updateOne({ stay: s.stay }, { submittedAt: new Date(clock) })
    await s.call('delete', '/review')
    expect(await status()).toBe('asked')
  })

  it('a deleted review can come back for a day, then it is gone', async () => {
    const s = await newStay({ proven: true })
    await s.call('post', '/review', words); await pass(s)
    await s.call('delete', '/review')
    expect((await shown(s)).list).toEqual([])
    await s.call('post', '/review/restore')
    expect((await shown(s)).list).toHaveLength(1)
    await s.call('delete', '/review')
    // What belongs to it goes with it: the votes and the owner's reply.
    const review = await s.id()
    await ReviewVote.create({ review, user: review })
    await OwnerWords.create({ building: s.pg._id, review, text: 'Test reply of the owner.', status: 'passed', sentAt: new Date() })
    await purge({ files, now: () => clock + RULES.undoMs + 1000 })
    expect(await StudentReview.countDocuments({ stay: s.stay })).toBe(0)
    expect([await ReviewVote.countDocuments({ review }), await OwnerWords.countDocuments({ review })]).toEqual([0, 0])
  })
})

describe('what readers can do', () => {
  it('a vote counts once for each person, and never for your own review', async () => {
    const s = await newStay({ proven: true })
    await s.call('post', '/review', words); await pass(s)
    const reader = await signIn(app, 'student901')
    const id = await s.id()
    expect((await post(visitor, `/api/reviews/${id}/vote`)).status).toBe(401)
    expect((await post(s.student, `/api/reviews/${id}/vote`)).status).toBe(403)
    expect((await post(reader, `/api/reviews/${id}/vote`)).body).toEqual({ voted: true, helpful: 1 })
    expect((await shown(s, reader)).list[0]).toMatchObject({ helpful: 1, voted: true })
    expect((await post(reader, `/api/reviews/${id}/vote`)).body).toEqual({ voted: false, helpful: 0 })
  })

  it('anyone can report one, and a person decides, with a reason that is kept', async () => {
    const s = await newStay({ proven: true })
    await s.call('post', '/review', words); await pass(s)
    const id = await s.id()
    expect((await post(visitor, `/api/reviews/${id}/report`, { reason: 'It names a person.' })).status).toBe(200)
    // A report alone changes nothing.
    expect((await shown(s)).list).toHaveLength(1)
    const { items } = (await checker.get('/api/staff/check')).body
    expect(items.find((i) => i.kind === 'report' && i.id === id)).toMatchObject({ pg: s.pg.name })
    expect((await check('post', `${id}/report`, { decision: 'remove', reason: 'short' })).status).toBe(400)
    await check('post', `${id}/report`, { decision: 'remove', reason: 'It names the caretaker.' })
    expect((await shown(s)).list).toEqual([])
    expect(await StudentReview.findById(id)).toMatchObject({ status: 'removed', removal: { reason: 'It names the caretaker.', by: expect.anything(), at: expect.any(Date) } })
    expect((await s.student.get('/api/me/reviews')).body.reviews[0]).toMatchObject({ status: 'removed', reason: 'It names the caretaker.' })
  })
})

describe('the score in the list', () => {
  it('needs 3 reviews, leaves out the ones that wait, and follows within half a minute', async () => {
    const pg = await addPg({ name: 'Test PG Scores' })
    const inList = async () => (await visitor.get('/api/pgs?q=scores')).body.pgs[0].reviews
    const later = () => { clock += RULES.scoresMs }
    for (let i = 0; i < 2; i++) await addRecord({ building: pg._id, review: {} })
    // Still lives there, so this one is held.
    await addRecord({ building: pg._id, movedOutOn: null, review: { scores: [1, 1, 1, 1, 1] } })
    later()
    expect(await inList()).toEqual({ count: 2 })
    const { review } = await addRecord({ building: pg._id, review: { scores: [1, 1, 1, 1, 1] } })
    expect(await inList()).toEqual({ count: 2 })
    later()
    expect(await inList()).toEqual({ count: 3, score: 3 })
    await StudentReview.updateOne({ _id: review._id }, { status: 'removed' })
    later()
    expect(await inList()).toEqual({ count: 2 })
  })
})

describe('reviews and the deposit rating', () => {
  it('have nothing to do with each other', async () => {
    const pg = await addPg({ name: 'Test PG Apart' })
    for (let i = 0; i < 5; i++) await addRecord({ building: pg._id })
    const publish = () => publishMonth({ now: () => Date.parse('2027-07-01T06:00:00+05:30') })
    await publish()
    const before = (await visitor.get(`/api/pgs/${pg.id}`)).body.pg.record
    for (let i = 0; i < 3; i++) await addRecord({ building: pg._id, movedOutOn: '2027-05-31', state: 'refunded_full', review: { scores: [1, 1, 1, 1, 1] } })
    await RatingSnapshot.deleteMany({}); await publish()
    const { record, reviews } = (await visitor.get(`/api/pgs/${pg.id}`)).body.pg
    expect(record).toEqual(before)
    expect(reviews).toMatchObject({ count: 3, score: 1 })
    await StudentReview.deleteMany({ building: pg._id })
    await RatingSnapshot.deleteMany({}); await publish()
    expect((await visitor.get(`/api/pgs/${pg.id}`)).body.pg.record).toEqual(before)
  })
})

describe('questions', () => {
  it('are answered only by students with a proven stay at that PG, and shown without names', async () => {
    const [proven, unproven] = [await newStay({ proven: true }), await newStay()]
    const asker = await signIn(app, 'student902')
    const ask = (agent) => post(agent, `/api/pgs/${proven.pg.id}/questions`, { text: 'Is there a study room?' })
    expect((await ask(visitor)).status).toBe(401)
    expect((await ask(asker)).status).toBe(201)
    const read = async () => (await visitor.get(`/api/pgs/${proven.pg.id}`)).body.pg.questions
    // A question without an answer is not public yet.
    expect(await read()).toEqual([])
    const { questions } = (await proven.student.get('/api/me/reviews')).body
    expect(questions).toMatchObject([{ text: 'Is there a study room?', pg: proven.pg.name }])
    expect((await unproven.student.get('/api/me/reviews')).body.questions).toEqual([])
    const answer = (agent) => post(agent, `/api/questions/${questions[0].id}/answers`, { text: 'Yes, on the first floor.' })
    expect((await answer(unproven.student)).status).toBe(403)
    expect((await answer(asker)).status).toBe(403)
    expect((await answer(proven.student)).status).toBe(201)
    expect((await answer(proven.student)).status).toBe(409)
    // A person reads it first, because an answer can name someone.
    expect(await read()).toEqual([])
    const waiting = (await proven.student.get('/api/me/reviews')).body.questions
    expect(waiting).toMatchObject([{ mine: { text: 'Yes, on the first floor.', status: 'waiting' } }])
    const newest = async () => (await checker.get('/api/staff/check')).body.items.find((i) => i.what === 'answer' && i.pg === proven.pg.name).id
    let id = await newest()
    const decide = (decision, reason) => checker.post(`/api/staff/check/answers/${id}/decide`).set('Origin', ORIGIN).send({ decision, reason })
    expect((await decide('passed', 'It names nobody.')).body.error.code).toBe('declare_first')
    await checker.post(`/api/staff/check/answers/${id}/declare`).set('Origin', ORIGIN).send({ free: true })
    expect((await checker.get(`/api/staff/check/answers/${id}`)).body).toEqual({ pg: proven.pg.name, text: 'Yes, on the first floor.', question: 'Is there a study room?', status: 'waiting' })
    // Refused: the student reads why, and can answer again.
    await decide('refused', 'It names the caretaker.')
    expect((await proven.student.get('/api/me/reviews')).body.questions).toMatchObject([{ mine: { status: 'refused', reason: 'It names the caretaker.' } }])
    expect(await read()).toEqual([])
    expect((await answer(proven.student)).status).toBe(201)
    id = await newest()
    await decide('passed', 'Now it names nobody.')
    expect(await read()).toEqual([{ id: questions[0].id, text: 'Is there a study room?', answers: ['Yes, on the first floor.'] }])
  })
})

it('everything about reviews is gone when the switch is off', async () => {
  const off = testApp({ now: () => clock })
  const s = await newStay({ proven: true })
  const student = await signIn(off, `student${300 + count}`)
  const id = '0123456789abcdef01234567'
  for (const [method, path] of [['post', `/api/stays/${s.stay}/review`], ['post', `/api/reviews/${id}/vote`], ['post', `/api/reviews/${id}/report`], ['post', `/api/pgs/${s.pg.id}/questions`], ['post', `/api/questions/${id}/answers`], ['get', '/api/me/reviews']]) {
    expect([path, (await student[method](path).set('Origin', ORIGIN).send(method === 'get' ? undefined : words)).status]).toEqual([path, 404])
  }
})
