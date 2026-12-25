import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { Activity } from '../src/models/Activity.js'
import { Evidence } from '../src/models/Evidence.js'
import { Stay } from '../src/models/Stay.js'
import { createReader } from '../src/services/reader.js'
import { ORIGIN, PNG, addPg, memoryStore, post, signIn, testApp, uploadFile, useDb } from './helpers.js'

// These start real programs, which takes long on a busy computer.
describe('the program that reads', { timeout: 20_000 }, () => {
  let reader
  const logged = []
  const logger = { warn: (...line) => logged.push(line) }
  // A stand-in for the real program: the same lines in and out.
  const run = (body, more) => {
    const code = `require('readline').createInterface({input:process.stdin}).on('line',(line)=>{const photo=Buffer.from(line,'base64').toString();${body}})`
    reader = createReader({ READ_PAPERS: true }, logger, { command: process.execPath, args: ['-e', code], ...more })
    return reader
  }
  const say = 'console.log(JSON.stringify({text:"read "+photo}))'
  afterEach(() => { reader?.stop(); logged.length = 0 })

  it('is not there when it is switched off', () => {
    expect(createReader({ READ_PAPERS: false }, logger, { command: 'must not start' })).toBe(null)
  })

  it('reads photos one after another, each with its own answer', async () => {
    const { read } = run(say)
    expect(await Promise.all(['a', 'b', 'c'].map((x) => read(Buffer.from(x))))).toEqual(['read a', 'read b', 'read c'])
  })

  it('goes on after a photo that it could not read, and names no content', async () => {
    const { read } = run(`if(photo==='bad')console.log(JSON.stringify({error:'ValueError'}));else ${say}`)
    await expect(read(Buffer.from('bad'))).rejects.toThrow('the reader failed: ValueError')
    expect(await read(Buffer.from('good'))).toBe('read good')
  })

  it('starts again after it stopped by itself', async () => {
    const { read } = run(`if(photo==='bad')process.exit(3);${say}`)
    await expect(read(Buffer.from('bad'))).rejects.toThrow('stopped')
    expect(logged).toEqual([[{ code: 3 }, 'the reader of papers has stopped']])
    expect(await read(Buffer.from('good'))).toBe('read good')
  })

  it('fails, and does not stop the site, when a line is broken off, and shows nothing of it', async () => {
    const { read } = run(`if(photo==='half'){process.stdout.write('{"text":"secret');process.exit(3)}if(photo==='odd')console.log('secret');else if(photo==='null')console.log('null');else ${say}`)
    for (const photo of ['odd', 'null', 'half']) {
      const err = await read(Buffer.from(photo)).catch((e) => e)
      expect(err.message).toMatch(/^the reader (failed|has stopped)/)
      expect(err.message).not.toContain('secret')
    }
    expect(await read(Buffer.from('good'))).toBe('read good')
    expect(JSON.stringify(logged)).not.toContain('secret')
  })

  it('is stopped when one photo takes too long', async () => {
    const { read } = run(`if(photo!=='slow')${say}`, { readMs: 700 })
    await expect(read(Buffer.from('slow'))).rejects.toThrow('stopped')
  })

  it('fails in words, and does not stop the site, when the program is missing', async () => {
    const { read } = createReader({ READ_PAPERS: true }, logger, { command: 'no-such-program' })
    await expect(read(Buffer.from('a'))).rejects.toThrow('stopped')
    await expect(read(Buffer.from('b'))).rejects.toThrow('stopped')
  })

  it('gets none of our passwords', async () => {
    process.env.SESSION_SECRET = 'only for this test'
    try { expect(await run('console.log(JSON.stringify({text:Object.keys(process.env).join(" ")}))').read(Buffer.from('a'))).not.toContain('SESSION') } finally { delete process.env.SESSION_SECRET }
  })
})

describe('what a checker gets', () => {
  useDb()
  let app, off, one, two, student, stay, files, asked = []
  let answer = async () => 'Paid ₹38,000 to pg1@upi on 3 Sep 2026. Aadhaar 0000 1111 2222'
  const at = (agent, method, path, body) => agent[method](`/api/staff/check/${path}`).set('Origin', ORIGIN).send(body)
  // Opens a file as the page does, then asks for its reading with the link it got.
  const open = async (agent, file, of = `stays/${stay}`) => {
    const { url } = (await at(agent, 'get', `${of}/files/${file}/link`)).body
    return at(agent, 'get', `${of}/files/${file}/reading${new URL(url, ORIGIN).search}`)
  }

  beforeAll(async () => {
    const store = memoryStore()
    app = testApp({ files: store, reader: { read: (photo) => { asked.push(photo); return answer() } } })
    off = testApp({ files: store })
    student = await signIn(app, 'student1')
    const pg = await addPg()
    stay = (await post(student, '/api/stays', { building: pg.id, movedIn: '2026-08-04' })).body.id
    const call = (method, path, body) => student[method](`/api/stays/${stay}${path}`).set('Origin', ORIGIN).send(body)
    await call('patch', '', { deposit: 1400000, rent: 700000, depositHow: 'upi', refundDays: 30, finished: true })
    const add = async (type, body = PNG) => (await uploadFile(student, stay, body, { type })).body.file.id
    files = { agreement: await add('agreement'), shot: await add('rent_payment', Buffer.concat([PNG, Buffer.from('1')])), pdf: await add('agreement', Buffer.from('%PDF-1.4 test')), chat: await add('owner_chat') }
    await call('put', '/rent/2026-09', { rent: 700000, electricity: 85000, method: 'upi', payee: 'PG1@upi', transactionId: 'TX 1234 5678', paidOn: '2026-09-03', file: files.shot })
    await Stay.updateOne({ _id: stay }, { verification: { status: 'asked', askedAt: new Date() } });
    [one, two] = await Promise.all([signIn(app, 'reviewer', { staff: true }), signIn(app, 'reviewer2', { staff: true })])
    await at(one, 'post', `stays/${stay}/declare`, { free: true })
  })

  it('the facts that each photo and PDF should show, and none for a chat', async () => {
    const list = Object.fromEntries((await at(one, 'get', `stays/${stay}`)).body.files.map((f) => [f.id, f.facts?.map((x) => x.kind)]))
    expect(list).toEqual({ [files.agreement]: ['student', 'pg', 'movedIn', 'deposit'], [files.shot]: ['paid', 'paidOn', 'payee', 'transactionId'], [files.pdf]: ['student', 'pg', 'movedIn', 'deposit'], [files.chat]: undefined })
    expect(asked).toEqual([])
  })

  it('what was read beside what was typed, once the photo is open', async () => {
    const res = await open(one, files.shot)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ aadhaar: true, facts: [
      { kind: 'paid', value: 785000, found: 'other', read: [3800000] }, { kind: 'paidOn', value: '2026-09-03', found: 'yes' },
      { kind: 'payee', value: 'pg1@upi', found: 'yes' }, { kind: 'transactionId', value: 'TX12345678', found: 'no' },
    ] })
    // The copy without location data is what the reader gets, and a second look does not read it again.
    expect(asked).toHaveLength(1)
    expect(asked[0].subarray(8, 12).toString()).toBe('WEBP')
    await open(one, files.shot)
    expect(asked).toHaveLength(1)
  })

  it('a PDF too: the reader gets the file itself, because there is no copy', async () => {
    const res = await open(one, files.pdf)
    expect([res.status, res.body.facts.map((f) => f.kind)]).toEqual([200, ['student', 'pg', 'movedIn', 'deposit']])
    expect(asked.at(-1).toString()).toBe('%PDF-1.4 test')
  })

  it('nothing without opening the photo first, and nothing with the link of someone else', async () => {
    const path = `stays/${stay}/files/${files.shot}/reading`
    expect((await at(one, 'get', path)).status).toBe(404)
    await at(two, 'post', `stays/${stay}/declare`, { free: true })
    const { url } = (await at(two, 'get', `stays/${stay}/files/${files.shot}/link`)).body
    expect((await at(two, 'get', path + new URL(url, ORIGIN).search)).status).toBe(200)
    expect((await at(one, 'get', path + new URL(url, ORIGIN).search)).status).toBe(404)
    const other = (await at(one, 'get', `stays/${stay}/files/${files.agreement}/link`)).body.url
    expect((await at(one, 'get', path + new URL(other, ORIGIN).search)).status).toBe(404)
  })

  it('nothing before the checker says that they have no link to the PG', async () => {
    const admin = await signIn(app, 'admin', { staff: true })
    const { url } = (await at(one, 'get', `stays/${stay}/files/${files.shot}/link`)).body
    expect((await at(admin, 'get', `stays/${stay}/files/${files.shot}/reading${new URL(url, ORIGIN).search}`)).body.error.code).toBe('declare_first')
  })

  it('nothing for a chat or a file of another stay', async () => {
    expect((await open(one, files.chat)).status).toBe(404)
    const others = await Evidence.create({ stay: '0123456789abcdef01234567', student: '0123456789abcdef01234567', type: 'agreement', mime: 'image/png', size: 1, sha256: 'x', key: 'k', copyKey: 'k.copy', uploadedAt: new Date() })
    expect((await at(one, 'get', `stays/${stay}/files/${others.id}/reading`)).status).toBe(404)
  })

  it('a clear answer when the reader fails, and a new try the next time', async () => {
    const works = answer
    answer = async () => { throw new Error('the reader has stopped') }
    const res = await open(one, files.agreement)
    expect([res.status, res.body.error]).toEqual([503, { code: 'not_read' }])
    answer = async () => 'Test PG 1. Test Student 1. 4 August 2026. Rs. 14,000'
    expect((await open(one, files.agreement)).body).toMatchObject({ aadhaar: false, facts: Array(4).fill({ found: 'yes' }) })
    answer = works
  })

  it('no text of a paper in the database or in the log', async () => {
    const kept = JSON.stringify([await Evidence.find().lean(), await Activity.find().lean()])
    expect(kept).not.toMatch(/38,000|0000 1111 2222/)
  })

  it('all as before when it is switched off', async () => {
    const checker = await signIn(off, 'reviewer', { staff: true })
    const { body } = await at(checker, 'get', `stays/${stay}`)
    expect(body.files).toHaveLength(4)
    expect(body.files.every((f) => !('facts' in f))).toBe(true)
    expect((await open(checker, files.shot)).status).toBe(404)
  })
})
