import { purge } from './files.js'

const HOUR = 3_600_000

// Regular work, once now and then every hour. A failed round is logged and tried again an hour later.
export function startChores(deps) {
  const round = () => purge(deps).catch((err) => deps.logger.error({ err }, 'chores failed'))
  round()
  setInterval(round, HOUR).unref()
}
