import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

// Two places to keep private files, behind the same three calls: put, get and remove.

export function localStore(folder) {
  const root = resolve(folder)
  const at = (key) => {
    const path = resolve(root, key)
    if (!path.startsWith(root + sep)) throw new Error('That file is outside the folder.')
    return path
  }
  return {
    async put(key, body) {
      await mkdir(dirname(at(key)), { recursive: true })
      await writeFile(at(key), body)
    },
    get: async (key) => readFile(at(key)),
    remove: async (key) => rm(at(key), { force: true }),
  }
}

// Not tested tonight: it needs a real bucket. The bucket must not be public.
export function s3Store(env) {
  const ready = import('@aws-sdk/client-s3').then((sdk) => ({
    sdk,
    client: new sdk.S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    }),
  }))
  const send = async (command, options) => {
    const { sdk, client } = await ready
    return client.send(new sdk[command]({ Bucket: env.S3_BUCKET, ...options }))
  }
  return {
    put: (key, body) => send('PutObjectCommand', { Key: key, Body: body }),
    get: async (key) => Buffer.from(await (await send('GetObjectCommand', { Key: key })).Body.transformToByteArray()),
    remove: (key) => send('DeleteObjectCommand', { Key: key }),
  }
}

// folder: where the files are kept on this computer, inside .local/.
export const createFiles = (env, folder = 'uploads') => (env.S3_BUCKET ? s3Store(env) : localStore(fileURLToPath(new URL(`../../../.local/${folder}`, import.meta.url))))
