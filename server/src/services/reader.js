import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { RULES } from '../config/rules.js'

const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url))
const PYTHON = at(`.local/parse/venv/${process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'}`)
const READ = ['-I', '-X', 'utf8', at('server/reader/read.py'), at('.local/parse/model'), String(RULES.readPages)]

// The program gets what Windows needs to start it, and none of our passwords and keys.
const settings = () => ({ ...Object.fromEntries(['SystemRoot', 'PATH', 'TEMP', 'TMP', 'USERPROFILE', 'HOME'].filter((k) => process.env[k]).map((k) => [k, process.env[k]])), HF_HOME: at('.local/parse/hf') })

// Turns a photo or a PDF into text, on this computer only: { read(photo) }. Null when it is switched off.
// Another reader needs the same one call, and nothing else in the site has to change.
export function createReader(env, logger, { command = PYTHON, args = READ, readMs = RULES.readMs } = {}) {
  if (!env.READ_PAPERS) return null
  let program, waiting
  function start() {
    const mine = spawn(command, args, { env: settings(), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    const answer = (how, what) => { const now = waiting; waiting = undefined; clearTimeout(now?.timer); now?.[how](what) }
    const ended = (code) => {
      if (program !== mine) return
      program = undefined
      logger.warn({ code }, 'the reader of papers has stopped')
      answer('reject', new Error('the reader has stopped'))
    }
    mine.on('error', (err) => ended(err.code)).on('exit', ended)
    mine.stdin.on('error', () => {})
    createInterface({ input: mine.stdout }).on('line', (line) => {
      if (program !== mine) return
      let said
      // A line that is broken off: begin again with a new program. The error is not logged, because it quotes the paper.
      try { said = JSON.parse(line) } catch { said = null }
      if (!said) { ended('broken line'); mine.kill(); return }
      if (typeof said.text === 'string') answer('resolve', said.text)
      else answer('reject', new Error(`the reader failed: ${said.error}`))
    })
    return mine
  }
  const ask = (photo) => new Promise((resolve, reject) => {
    program ??= start()
    waiting = { resolve, reject, timer: setTimeout(() => program?.kill(), readMs) }
    program.stdin.write(`${photo.toString('base64')}\n`)
  })
  // Loading takes some seconds, so it begins now and not with the first photo.
  program = start()
  let last = Promise.resolve()
  return { read: (photo) => (last = last.catch(() => {}).then(() => ask(photo))), stop: () => { const mine = program; program = undefined; mine?.stdin.end() } }
}
