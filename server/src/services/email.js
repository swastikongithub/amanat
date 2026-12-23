import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

// Two ways to send an email, behind one call: send({ key, to, subject, text }).

// On this computer nothing is sent. Each email becomes a text file.
export function outbox(folder) {
  return {
    async send({ key, to, subject, text }) {
      await mkdir(folder, { recursive: true })
      await writeFile(`${folder}/${key.replace(/[^\w-]/g, '_')}.txt`, `To: ${to}\nSubject: ${subject}\n\n${text}\n`)
    },
  }
}

// Not tested tonight: it needs a real account at resend.com. The key makes the provider ignore a second copy too.
export function resend(env) {
  return {
    async send({ key, to, subject, text }) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.EMAIL_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
        signal: AbortSignal.timeout(15_000),
      })
      if (!res.ok) throw new Error(`The email service answered ${res.status}`)
    },
  }
}

export const createEmail = (env) => (env.EMAIL_API_KEY ? resend(env) : outbox(fileURLToPath(new URL('../../../.local/outbox', import.meta.url))))
