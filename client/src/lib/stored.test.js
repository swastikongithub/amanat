import { beforeEach, expect, it, vi } from 'vitest'

// A tab of a browser: what it keeps outlives a reload, the modules do not.
class Tab {
  getItem(key) { return this[key] ?? null }
  setItem(key, value) { this[key] = String(value) }
  removeItem(key) { delete this[key] }
  clear() { for (const key of Object.keys(this)) delete this[key] }
}
let tab
const reload = async () => {
  vi.resetModules()
  vi.stubGlobal('window', { sessionStorage: tab, localStorage: new Tab(), addEventListener() {}, removeEventListener() {} })
  const { stored, ...rest } = await import('./stored.js')
  return { ...rest, draft: stored('amanat.claim', { name: '' }, 'sessionStorage') }
}
beforeEach(() => { tab = new Tab() })

it('takes what a visitor typed along when they sign in', async () => {
  const { draft, tabBelongsTo } = await reload()
  draft.set({ name: 'Test Visitor' })
  tabBelongsTo('a')
  expect(draft.get()).toEqual({ name: 'Test Visitor' })
  // It is theirs now, and no longer that of any visitor.
  tabBelongsTo('')
  expect(draft.get()).toEqual({ name: '' })
})

it('shows each person only what they typed themselves, also after a reload', async () => {
  let page = await reload()
  page.tabBelongsTo('a')
  page.draft.set({ name: 'Test A' })
  page = await reload()
  expect(page.draft.get()).toEqual({ name: 'Test A' })
  page.tabBelongsTo('b')
  expect(page.draft.get()).toEqual({ name: '' })
  page.draft.set({ name: 'Test B' })
  page = await reload()
  page.tabBelongsTo('a')
  expect(page.draft.get()).toEqual({ name: 'Test A' })
})

it('tells every part of the page when the person changes', async () => {
  const { draft, tabBelongsTo } = await reload()
  tabBelongsTo('a')
  draft.set({ name: 'Test A' })
  tabBelongsTo('b')
  expect(draft.get()).toEqual({ name: '' })
  draft.set((old) => ({ name: `${old.name}Test B` }))
  expect(JSON.stringify(tab)).toContain('Test B')
})

it('keeps nothing after a sign-out, and goes on in a window that keeps nothing at all', async () => {
  let page = await reload()
  page.draft.set({ name: 'Test A' })
  page.emptyTab()
  expect(Object.keys(tab)).toEqual([])
  tab = new Proxy({}, { get() { throw new Error('blocked') }, ownKeys() { throw new Error('blocked') } })
  page = await reload()
  page.draft.set({ name: 'Test A' })
  page.tabBelongsTo('a')
  page.emptyTab()
  expect(page.draft.get()).toEqual({ name: 'Test A' })
})
