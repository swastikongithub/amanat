import { backUp } from './backup.js'
import { syncCases } from './cases.js'
import { moveCases } from './checking.js'
import { forgetOldProof, purge } from './files.js'
import { publishMonth } from './publish.js'
import { runReminders } from './reminders.js'

const HOUR = 3_600_000

// Regular work, once now and then every hour. A failed round is logged and tried again an hour later.
export function startChores(deps) {
  const round = async () => {
    for (const chore of [purge, forgetOldProof, syncCases, moveCases, publishMonth, runReminders, backUp]) await chore(deps).catch((err) => deps.logger.error({ err }, `${chore.name} failed`))
  }
  round()
  setInterval(round, HOUR).unref()
}
