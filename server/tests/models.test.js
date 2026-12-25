import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

const folder = new URL('../src/models/', import.meta.url)
// Loaded before the test, as in every other test file: the first one brings all of Mongoose along, which takes seconds on a busy computer.
const files = []
for (const file of readdirSync(folder).filter((f) => f !== 'mongoose.js')) files.push([file, await import(new URL(file, folder).href)])

it('every model refuses unknown fields, whatever order the files load in', () => {
  for (const [file, exported] of files) {
    expect([file, readFileSync(new URL(file, folder), 'utf8').includes("from 'mongoose'")]).toEqual([file, false])
    for (const model of Object.values(exported)) {
      if (model?.modelName) expect(() => new model({ surprise: 1 }), model.modelName).toThrow('surprise')
    }
  }
})
