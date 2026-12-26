import { fileURLToPath } from 'node:url'
import express from 'express'

const dist = fileURLToPath(new URL('../../client/dist', import.meta.url))

// What the two pages that most links lead to will ask for. The browser hears it with the page, and asks together with the code,
// not after it. That saves a slow phone one round trip.
const ONE_PG = /^\/pgs\/[0-9a-f]{24}$/
export const dataOf = ({ path, url }) => (ONE_PG.test(path) ? `/api${path}` : url === '/pgs' ? '/api/pgs?' : undefined)

// The built site. Files in /assets have their content in their name, so they can be kept for a year.
export function builtClient() {
  const client = express.Router()
  client.use('/assets', express.static(`${dist}/assets`, { index: false, immutable: true, maxAge: '1y', fallthrough: false }))
  client.use(express.static(dist, { index: false, maxAge: '1h' }))
  client.get('/{*path}', (req, res) => {
    const data = dataOf(req)
    // The sign-in has a page that is dark from the first moment, see vite.config.js.
    res.sendFile(req.path === '/signin' ? 'signin.html' : 'index.html', { root: dist, headers: { 'Cache-Control': 'no-cache', ...(data && { Link: `<${data}>; rel=preload; as=fetch; crossorigin` }) } })
  })
  return client
}
