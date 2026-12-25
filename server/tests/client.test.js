import { expect, it } from 'vitest'
import { dataOf } from '../src/client.js'

const ID = '0123456789abcdef01234567'
const of = (url) => dataOf({ url, path: url.split('?')[0] })

it('tells the browser which data the page will ask for', () => {
  expect(of(`/pgs/${ID}`)).toBe(`/api/pgs/${ID}`)
  // A link from WhatsApp often has something added to it.
  expect(of(`/pgs/${ID}?fbclid=abc`)).toBe(`/api/pgs/${ID}`)
  expect(of('/pgs')).toBe('/api/pgs?')
})

it('says nothing where the page asks for something else', () => {
  for (const url of ['/', '/pgs?area=Law+Gate', '/pgs/new', `/pgs/${ID}/review`, '/pgs/0123', `/pgs/${ID}"><x`, '/me']) expect(of(url)).toBeUndefined()
})
