import { fileURLToPath } from 'node:url'
import express from 'express'

const dist = fileURLToPath(new URL('../../client/dist', import.meta.url))

// The built site. Files in /assets have their content in their name, so they can be kept for a year.
export function builtClient() {
  const client = express.Router()
  client.use('/assets', express.static(`${dist}/assets`, { index: false, immutable: true, maxAge: '1y', fallthrough: false }))
  client.use(express.static(dist, { index: false, maxAge: '1h' }))
  client.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist, headers: { 'Cache-Control': 'no-cache' } }))
  return client
}
