// npm run deploy: puts the last commit on the live site. It needs Docker, the Azure tool ("az login") and a filled-in .env.live.
import { execFileSync, execSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { loadEnv } from '../src/config/env.js'

const root = fileURLToPath(new URL('../../', import.meta.url))
const APP = '--name amanat-pg --resource-group amanat'
const PORT = '5173'
const SETTINGS = '.local/azure.json'

const run = (command) => execSync(command, { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] })
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const stop = (why) => { console.error(why); process.exit(1) }

const live = Object.fromEntries(Object.entries(parseEnv(readFileSync(`${root}.env.live`, 'utf8'))).filter(([, value]) => value))
let env
try { env = loadEnv(live) } catch (err) { stop(err.message.replace('.env:', '.env.live:')) }
if (env.NODE_ENV !== 'production') stop('NODE_ENV in .env.live must be production.')
if (git('status', '--porcelain', '--', 'client', 'server', 'package.json', 'package-lock.json', 'Dockerfile', '.dockerignore')) stop('Commit your changes first: the live site gets only what is committed.')

const image = `ghcr.io/swastikongithub/amanat:${git('rev-parse', '--short', 'HEAD')}`
console.log(`Building and uploading ${image}`)
run(`docker build --quiet --platform linux/amd64 --provenance=false -t ${image} .`)
run(`docker push --quiet ${image}`)

console.log('Sending the settings and starting it')
mkdirSync(`${root}.local`, { recursive: true })
try {
  // By file, so that no secret stands in a command or on the screen.
  writeFileSync(root + SETTINGS, JSON.stringify({ ...live, PORT, WEBSITES_PORT: PORT, WEBSITES_ENABLE_APP_SERVICE_STORAGE: 'false' }), { mode: 0o600 })
  run(`az webapp config appsettings set ${APP} --settings @${SETTINGS} --output none`)
} finally { rmSync(root + SETTINGS, { force: true }) }
run(`az webapp config container set ${APP} --container-image-name ${image} --container-registry-url https://ghcr.io --output none`)
run(`az webapp restart ${APP}`)

// The old version answers until the new one is ready, so compare the page itself.
const page = execSync(`docker run --rm ${image} cat client/dist/index.html`, { cwd: root, encoding: 'utf8' })
for (const end = Date.now() + 300_000; Date.now() < end; await new Promise((go) => { setTimeout(go, 5000) })) {
  const get = (path) => fetch(env.APP_URL + path, { signal: AbortSignal.timeout(10_000) }).catch(() => null)
  const [health, home] = await Promise.all([get('/api/health'), get('/')])
  if (health?.ok && home?.ok && (await home.text()) === page) { console.log(`It is live: ${env.APP_URL}`); process.exit(0) }
}
stop(`No answer from the new version after 5 minutes. Look at: az webapp log tail ${APP}`)
