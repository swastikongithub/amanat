import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import request from 'supertest'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../src/config/rules.js'
import { Evidence } from '../src/models/Evidence.js'
import { Upload } from '../src/models/Upload.js'
import { purge } from '../src/services/files.js'
import { localStore } from '../src/services/store.js'
import { ORIGIN, PNG, addPg, cookieOf, memoryStore, post, signIn, testApp, uploadFile, useDb } from './helpers.js'

useDb()

const files = memoryStore()
let clock = Date.now()
let app, student, stay
beforeAll(async () => {
  app = testApp({ files, now: () => clock })
  student = await signIn(app, 'student1')
  stay = (await post(student, '/api/stays', { building: (await addPg()).id, movedIn: '2026-12-01' })).body.id
})
const send = (body, options) => uploadFile(student, stay, body, { type: 'agreement', ...options })
const fileList = async () => (await student.get(`/api/stays/${stay}`)).body.stay.files

describe('uploading', () => {
  it('refuses a renamed .exe, whatever it claims to be', async () => {
    const exe = Buffer.concat([Buffer.from('MZ\x90\x00'), Buffer.alloc(200)])
    for (const type of ['agreement', 'room_photo']) {
      const res = await send(exe, { type, ...(type === 'room_photo' && { area: 'bed' }) })
      expect(res.status).toBe(415)
      expect(res.body.error.code).toBe('wrong_type')
    }
    const sneaky = [Buffer.from('%PDF'), Buffer.from('<html>%PDF-1.7</html>'), Buffer.concat([PNG.subarray(0, 8), exe]), Buffer.from('GIF89a')]
    for (const body of sneaky) expect((await send(body)).status).toBe(415)
    expect(await fileList()).toEqual([])
    // Nothing of a refused file stays behind.
    expect(files.keys()).toEqual([])
  })

  it('accepts JPG, PNG, WebP and PDF', async () => {
    const image = sharp({ create: { width: 40, height: 30, channels: 3, background: '#884422' } })
    const bodies = [await image.clone().jpeg().toBuffer(), PNG, await image.clone().webp().toBuffer(), Buffer.from('%PDF-1.7\n%%EOF')]
    for (const body of bodies) expect((await send(body)).status).toBe(200)
    expect((await fileList()).map((f) => f.kind)).toEqual(['image', 'image', 'image', 'pdf'])
  })

  it('takes a PDF as an agreement but not as a room photo', async () => {
    expect((await send(Buffer.from('%PDF-1.7\n%%EOF'), { type: 'room_photo', area: 'bed' })).status).toBe(415)
  })

  it('refuses a file over 10 MB before anything is sent, and one that lies about its size', async () => {
    const big = await post(student, `/api/stays/${stay}/uploads`, { type: 'agreement', size: RULES.fileBytes + 1 })
    expect([big.status, big.body.error.code]).toEqual([413, 'too_large'])
    const { body } = await post(student, `/api/stays/${stay}/uploads`, { type: 'agreement', size: 10 })
    const more = await student.put(`/api/stays/${stay}/uploads/${body.id}?at=0`).set('Origin', ORIGIN).type('application/octet-stream').send(Buffer.alloc(11))
    expect(more.status).toBe(413)
  })

  it('carries on where it stopped after a dropped connection', async () => {
    const body = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(1000, 65), Buffer.from('\n%%EOF')])
    const { body: { id } } = await post(student, `/api/stays/${stay}/uploads`, { type: 'police_form', size: body.length })
    const put = (at, part) => student.put(`/api/stays/${stay}/uploads/${id}?at=${at}`).set('Origin', ORIGIN).type('application/octet-stream').send(part)
    expect((await put(0, body.subarray(0, 400))).body).toEqual({ at: 400 })
    // The answer got lost, so the same part arrives again. Then one arrives too early.
    expect((await put(0, body.subarray(0, 400))).status).toBe(409)
    expect((await put(600, body.subarray(600))).status).toBe(409)
    expect((await student.get(`/api/stays/${stay}/uploads/${id}`)).body).toEqual({ at: 400 })
    const done = await put(400, body.subarray(400))
    expect(done.body.file).toMatchObject({ type: 'police_form', kind: 'pdf' })
    const saved = await Evidence.findById(done.body.file.id)
    expect((await files.get(saved.key)).equals(body)).toBe(true)
    expect(saved.size).toBe(body.length)
    expect(files.keys().filter((k) => k.startsWith('parts/'))).toEqual([])
  })

  it('keeps the original, and shows a copy without location data', async () => {
    const photo = await sharp({ create: { width: 60, height: 40, channels: 3, background: '#336699' } })
      .jpeg().withExif({ IFD0: { Make: 'TestCamera' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '31/1 15/1 0/1' } }).toBuffer()
    expect(photo.includes('TestCamera')).toBe(true)
    const { body: { file } } = await send(photo, { type: 'room_photo', area: 'wall' })
    const saved = await Evidence.findById(file.id)
    expect((await files.get(saved.key)).equals(photo)).toBe(true)
    const { body: { url } } = await student.get(`/api/stays/${stay}/files/${file.id}/link`)
    const shown = await student.get(url).buffer(true)
    expect(shown.headers['content-type']).toBe('image/webp')
    expect((await sharp(shown.body).metadata()).exif).toBeUndefined()
    expect(shown.body.includes('TestCamera')).toBe(false)
  })

  it('never shows storage keys or fingerprints', async () => {
    const text = JSON.stringify((await student.get(`/api/stays/${stay}`)).body)
    expect(text).not.toMatch(/sha256|"key"|copyKey/)
  })
})

describe('private links', () => {
  let id, url
  beforeAll(async () => {
    id = (await send(PNG)).body.file.id
    url = (await student.get(`/api/stays/${stay}/files/${id}/link`)).body.url
  })

  it('open for five minutes, then stop', async () => {
    const start = clock
    expect((await student.get(url)).status).toBe(200)
    clock = start + 5 * 60_000 - 1000
    expect((await student.get(url)).status).toBe(200)
    clock = start + 5 * 60_000 + 1000
    expect((await student.get(url)).status).toBe(404)
    clock = start
  })

  it('cannot be changed to last longer or to open another file', async () => {
    const other = (await send(PNG)).body.file.id
    const link = new URL(url, ORIGIN)
    const later = new URL(link); later.searchParams.set('until', String(clock + 86_400_000))
    for (const bad of [url.replace(id, other), later.pathname + later.search, link.pathname, `${url}x`]) {
      expect((await student.get(bad)).status).toBe(404)
    }
  })

  it('work only for the person they were made for', async () => {
    const b = await signIn(app, 'student2')
    expect((await b.get(url)).status).toBe(404)
    expect((await request(app).get(url)).status).toBe(404)
    expect((await request(app).get(url).set('Cookie', cookieOf(student))).status).toBe(200)
  })

  it('are never kept by a browser or a shared cache', async () => {
    const { headers } = await student.get(url)
    expect(headers['cache-control']).toBe('private, no-store')
    expect(headers['x-content-type-options']).toBe('nosniff')
  })
})

describe('deleting', () => {
  const remove = (id) => student.delete(`/api/stays/${stay}/files/${id}`).set('Origin', ORIGIN)

  it('can be undone for a day, then the file is gone for good', async () => {
    const { id } = (await send(PNG)).body.file
    const { url } = (await student.get(`/api/stays/${stay}/files/${id}/link`)).body
    const { key, copyKey } = await Evidence.findById(id)
    await remove(id)
    expect((await fileList()).some((f) => f.id === id)).toBe(false)
    expect((await student.get(url)).status).toBe(404)
    await post(student, `/api/stays/${stay}/files/${id}/restore`)
    expect((await fileList()).some((f) => f.id === id)).toBe(true)

    await remove(id)
    const start = clock
    await purge({ files, now: () => start + RULES.undoMs - 1000 })
    expect(files.keys()).toContain(key)
    await purge({ files, now: () => start + RULES.undoMs + 1000 })
    expect(files.keys()).not.toContain(key)
    expect(files.keys()).not.toContain(copyKey)
    expect(await Evidence.findById(id)).toBeNull()
  })

  it('throws away uploads that were never finished', async () => {
    const { body } = await post(student, `/api/stays/${stay}/uploads`, { type: 'agreement', size: 100 })
    await student.put(`/api/stays/${stay}/uploads/${body.id}?at=0`).set('Origin', ORIGIN).type('application/octet-stream').send(Buffer.alloc(50))
    expect(files.keys().some((k) => k.startsWith('parts/'))).toBe(true)
    await purge({ files, now: () => clock + RULES.undoMs + 1000 })
    expect(files.keys().some((k) => k.startsWith('parts/'))).toBe(false)
    expect(await Upload.countDocuments()).toBe(0)
  })
})

describe('files kept on this computer', () => {
  const folder = mkdtempSync(fileURLToPath(new URL('../../.local/test-', import.meta.url)))
  afterAll(() => rmSync(folder, { recursive: true }))

  it('are saved, read, and removed', async () => {
    const store = localStore(folder)
    await store.put('a/b', Buffer.from('hello'))
    expect(String(await store.get('a/b'))).toBe('hello')
    await store.remove('a/b')
    await store.remove('a/b')
    await expect(store.get('a/b')).rejects.toThrow()
    expect(readdirSync(folder, { recursive: true }).filter((f) => String(f).endsWith('b'))).toEqual([])
  })

  it('never leave their folder', async () => {
    await expect(localStore(folder).put('../outside', Buffer.from('x'))).rejects.toThrow()
  })
})
