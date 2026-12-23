import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

const folder = new URL('../src/models/', import.meta.url)

it('every model refuses unknown fields, whatever order the files load in', async () => {
  for (const file of readdirSync(folder).filter((f) => f !== 'mongoose.js')) {
    expect([file, readFileSync(new URL(file, folder), 'utf8').includes("from 'mongoose'")]).toEqual([file, false])
    for (const model of Object.values(await import(new URL(file, folder).href))) {
      if (model?.modelName) expect(() => new model({ surprise: 1 }), model.modelName).toThrow('surprise')
    }
  }
})
