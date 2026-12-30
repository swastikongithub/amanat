import { expect, test } from '@playwright/test'
import { accessible, newStudent, pgNamed } from './helpers.js'

const heading = (page, name) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
const press = (page, name) => page.getByRole('button', { name, exact: true }).click()

// Stands in for Google. Gives what the site asked for, and opens a page of ours in its place.
async function catchGoogle(page, answer = { json: { url: '/help' } }) {
  const asked = []
  await page.route('**/api/auth/google/start', (r) => { asked.push(r.request().postDataJSON()); return r.fulfill(answer) })
  return asked
}

// A browser in which somebody has signed in before.
const beenHere = (page) => page.addInitScript(() => localStorage.setItem('amanat.beenIn', 'true'))

test('two steps lead to Google, Back keeps the answer, and both answers go to the server', async ({ page }) => {
  const asked = await catchGoogle(page)
  await page.goto('/signin?next=%2Fme%2Frent')
  await heading(page, 'Keep proof from the first day')
  await press(page, 'Start my record')
  await expect(page).toHaveURL('/signin?next=%2Fme%2Frent&step=1')
  await heading(page, 'Are you 18 or older?')
  // Neither answer is suggested.
  for (const name of ['Yes, I am', 'No, I am younger']) await expect(page.getByRole('button', { name })).not.toHaveAttribute('aria-pressed', 'true')
  await press(page, 'Yes, I am')
  await expect(page).toHaveURL('/signin?next=%2Fme%2Frent&step=2')
  await heading(page, 'This is what Amanat keeps')

  await page.goBack()
  await heading(page, 'Are you 18 or older?')
  await expect(page.getByRole('button', { name: 'Yes, I am' })).toHaveAttribute('aria-pressed', 'true')
  await page.goForward()
  await heading(page, 'This is what Amanat keeps')
  // The arrow does the same as Back of the browser.
  await press(page, 'Back')
  await expect(page).toHaveURL('/signin?next=%2Fme%2Frent&step=1')
  await press(page, 'Yes, I am')

  // The page that explains all of it leads back to the same step.
  await page.getByRole('link', { name: 'Read all of it' }).click()
  await heading(page, 'Privacy and terms')
  await page.goBack()
  await heading(page, 'This is what Amanat keeps')
  const google = page.getByRole('button', { name: 'Continue with Google' })
  await expect(google).toHaveAccessibleDescription('Continue, and you agree to this.')
  await google.click()
  await expect(page).toHaveURL('/help')
  expect(asked).toEqual([{ adult: true, consent: true, returnTo: '/me/rent' }])
  // Back from Google: the same step, with a button that works.
  await page.goBack()
  await heading(page, 'This is what Amanat keeps')
  await expect(google).not.toHaveAttribute('aria-busy', 'true')
})

test('"Sign in" asks the two questions before Google where nobody has signed in yet', async ({ page }) => {
  const asked = await catchGoogle(page)
  await page.goto('/signin?next=%2Fme')
  await press(page, 'Sign in')
  await expect(page).toHaveURL('/signin?next=%2Fme&step=1')
  await heading(page, 'Are you 18 or older?')
  expect(asked).toEqual([])
  await press(page, 'Yes, I am')
  await press(page, 'Continue with Google')
  await expect(page).toHaveURL('/help')
  expect(asked).toEqual([{ adult: true, consent: true, returnTo: '/me' }])
})

test('"Sign in" goes straight to Google where somebody has signed in before, and says only that', async ({ page }) => {
  await beenHere(page)
  const asked = await catchGoogle(page)
  await page.goto('/signin?next=%2Fme')
  await press(page, 'Sign in')
  await expect(page).toHaveURL('/help')
  expect(asked).toEqual([{ signIn: true, returnTo: '/me' }])
})

test('without a record, "Sign in" opens the first step and says why, and the way back is kept', async ({ page }) => {
  await page.goto('/me')
  await expect(page).toHaveURL('/signin?next=%2Fme')
  await press(page, 'student3')
  await expect(page).toHaveURL('/signin?problem=no_record&next=%2Fme')
  await heading(page, 'Are you 18 or older?')
  await expect(page.getByRole('alert')).toContainText('There is no record for this Google account yet. To start one, you need to be 18.')
  await press(page, 'Yes, I am')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await press(page, 'student3')
  await expect(page).toHaveURL('/me')
  await heading(page, 'My deposit')
  // Signed in, there is nothing to do here.
  await page.goto('/signin')
  await expect(page).toHaveURL('/me')
})

test('someone younger is sent on, and nothing about it is saved anywhere', async ({ page }) => {
  const sent = []
  page.on('request', (r) => r.method() !== 'GET' && sent.push(r.url()))
  await page.goto('/signin?step=1')
  await press(page, 'No, I am younger')
  await heading(page, 'You can look at every PG, but not keep a record yet')
  await expect(page.getByRole('button', { name: /Google|student/ })).toHaveCount(0)
  const kept = await page.evaluate(() => JSON.stringify([location.href, history.state, { ...localStorage }, { ...sessionStorage }, document.cookie]))
  expect(kept).not.toMatch(/young|adult|18/i)
  expect(sent).toEqual([])
  // A wrong press can be put right, with the arrow and with Back of the browser.
  await press(page, 'Back')
  await heading(page, 'Are you 18 or older?')
  await press(page, 'No, I am younger')
  await heading(page, 'You can look at every PG, but not keep a record yet')
  await page.goBack()
  await heading(page, 'Are you 18 or older?')
  await press(page, 'No, I am younger')
  await page.locator('main').getByRole('link', { name: 'Find a PG' }).click()
  await expect(page).toHaveURL('/pgs')
})

test('a link straight to the second step still asks the first question', async ({ page }) => {
  await page.goto('/signin?step=2')
  await heading(page, 'Are you 18 or older?')
  await press(page, 'Yes, I am')
  await heading(page, 'This is what Amanat keeps')
})

test('every problem has its words, and is gone with the next step', async ({ page }) => {
  const says = {
    expired: 'That sign-in took too long, or was opened twice. Please start again.',
    cancelled: 'You closed the Google page before it finished. Nothing was saved.',
    google: 'Signing in did not work. Please try again.',
    blocked: 'This account is closed. Write to us from the Help page if that is a mistake.',
  }
  for (const [problem, words] of Object.entries(says)) {
    await page.goto(`/signin?problem=${problem}`)
    await heading(page, 'Keep proof from the first day')
    await expect(page.getByRole('alert')).toContainText(words)
  }
  await expect(page.getByRole('alert').getByRole('link', { name: 'Help' })).toBeVisible()
  await press(page, 'Start my record')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.goto('/signin?problem=nonsense')
  await expect(page.getByText('Two short steps, and your light is on.')).toBeVisible()
})

test('a sign-in that cannot start says why, and can be tried again', async ({ page, context }) => {
  await beenHere(page)
  await page.goto('/signin')
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true })
  for (const [answer, words] of [
    [{ status: 503, json: { error: { code: 'google_off' } } }, 'Google sign-in is not set up on this computer yet.'],
    [{ status: 429, json: { error: { code: 'too_many' } } }, 'That was a lot of requests in a short time. Wait a minute, then try again.'],
    [{ status: 500, json: {} }, 'Signing in did not work. Please try again.'],
  ]) {
    await catchGoogle(page, answer)
    await signIn.click()
    await expect(page.getByRole('alert')).toHaveText(words)
    await page.unroute('**/api/auth/google/start')
  }
  await context.setOffline(true)
  await signIn.click()
  await expect(page.getByRole('alert')).toHaveText('You are offline. Connect to the internet, then try again.')
  await context.setOffline(false)
  await catchGoogle(page)
  await signIn.click()
  await expect(page).toHaveURL('/help')
})

test('closing leads to the page they came from, from every step', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  const pg = `/pgs/${await pgNamed(page, 'Test PG 2')}`
  for (const steps of [[], ['Start my record'], ['Start my record', 'No, I am younger'], ['Start my record', 'Yes, I am']]) {
    await page.goto(pg)
    await page.getByRole('link', { name: /moving in/ }).first().click()
    await heading(page, 'Keep proof from the first day')
    for (const name of steps) await press(page, name)
    await press(page, 'Close')
    await expect(page).toHaveURL(pg)
  }
  // Whoever came straight here has no page to go back to.
  await page.goto('/signin?step=1')
  await press(page, 'Yes, I am')
  await press(page, 'Not now')
  await expect(page).toHaveURL('/pgs')
})

test('it works with the keyboard alone, and each question starts at its heading', async ({ page }) => {
  await catchGoogle(page)
  const tabTo = async (name) => {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      if (await page.evaluate((n) => (document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent) === n, name)) return
    }
    throw new Error(`Tab never reached ${name}`)
  }
  await page.goto('/signin')
  await heading(page, 'Keep proof from the first day')
  await tabTo('Start my record')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Are you 18 or older?' })).toBeFocused()
  await tabTo('Yes, I am')
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { level: 1, name: 'This is what Amanat keeps' })).toBeFocused()
  await tabTo('Continue with Google')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/help')
})

for (const [name, title, path, answer] of [
  ['the first screen', 'Keep proof from the first day', '/signin'],
  ['step 1', 'Are you 18 or older?', '/signin?step=1'],
  ['step 2', 'This is what Amanat keeps', '/signin?step=1', 'Yes, I am'],
  ['someone younger', 'You can look at every PG, but not keep a record yet', '/signin?step=1', 'No, I am younger'],
]) {
  test(`${name}: everything is in view on a phone, fits at every width and is accessible`, async ({ page }) => {
    for (const [width, height] of [[1440, 900], [1366, 768], [820, 1180], [412, 780], [390, 700], [360, 640], [320, 844]]) {
      await page.setViewportSize({ width, height })
      await page.goto(path)
      if (answer) await press(page, answer)
      await heading(page, title)
      const last = page.locator('.enter-act > :last-child')
      await expect(last).toBeVisible()
      const box = await last.boundingBox()
      expect([width, box.x >= 0 && box.x + box.width <= width, box.y + box.height <= height]).toEqual([width, true, true])
      expect([width, await page.evaluate(() => document.documentElement.scrollWidth)]).toEqual([width, width])
      if (width === 390 || width === 1440) await accessible(page)
    }
  })
}

test('it stays readable with text twice as large', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/signin?step=1')
  await page.addStyleTag({ content: 'html{font-size:200%}' })
  await press(page, 'Yes, I am')
  await page.getByRole('button', { name: 'Not now' }).scrollIntoViewIfNeeded()
  // Nothing lies on anything else, from the top to the bottom.
  const parts = await page.locator('.enter h1, .enter-facts li, .enter-words > a, .enter-act > *').evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ top, bottom }) => [top, bottom]))
  for (const [i, [top]] of parts.entries()) if (i) expect(top).toBeGreaterThanOrEqual(parts[i - 1][1] - 1)
})

test('a student who is signed in never sees the sign-in', async ({ page }) => {
  await newStudent(page)
  const faults = []
  page.on('pageerror', (e) => faults.push(e.message))
  // It keeps the way they were going, and nothing breaks for a moment.
  await page.goto('/signin?next=%2Fpgs%2Fnew')
  await expect(page).toHaveURL('/pgs/new')
  await page.goto('/signin')
  await expect(page).toHaveURL('/me')
  expect(faults).toEqual([])
})

// From here on with the stand-in for Google in e2e/server.js, which has a page to choose an account on.
const choose = (page, who) => page.getByRole('link', { name: who }).click()
const atGoogle = (page) => { let times = 0; page.on('framenavigated', (f) => { if (f.url().includes('/test-google') && f === page.mainFrame()) times++ }); return () => times }

test('a new student chooses the Google account once, sees their light and lands on My deposit with the tour', async ({ page }) => {
  const times = atGoogle(page)
  await page.goto('/me')
  await press(page, 'Sign in')
  await heading(page, 'Are you 18 or older?')
  await press(page, 'Yes, I am')
  await press(page, 'Continue with Google')
  await choose(page, 'anna')
  await heading(page, 'Your light is on, Anna')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await heading(page, 'My deposit')
  await expect(page).toHaveURL('/me')
  await expect(page.getByRole('complementary', { name: 'A short tour' })).toContainText('See what each part does')
  expect(times()).toBe(1)

  // The browser keeps only that somebody was here. Signing out and in again: no questions, a greeting, and the page they came from. The sign-in is not in the way of Back.
  await page.request.post('/api/auth/signout', { headers: { Origin: new URL(page.url()).origin } })
  await page.goto('/pgs')
  await page.goto('/signin?next=%2Fpgs%2Fnew')
  await press(page, 'Sign in')
  await choose(page, 'anna')
  await heading(page, 'Welcome back, Anna')
  await heading(page, 'Add a missing PG')
  await expect(page).toHaveURL('/pgs/new')
  expect(await page.evaluate(() => localStorage.getItem('amanat.beenIn'))).toBe('true')

  // On a new phone they answer once more, and find everything as it was.
  await page.request.post('/api/auth/signout', { headers: { Origin: new URL(page.url()).origin } })
  await page.evaluate(() => localStorage.removeItem('amanat.beenIn'))
  await page.goto('/signin?next=%2Fpgs%2Fnew')
  await press(page, 'Sign in')
  await press(page, 'Yes, I am')
  await press(page, 'Continue with Google')
  await choose(page, 'anna')
  await heading(page, 'Welcome back, Anna')
})

test('a second account on a shared computer still answers before it gets a record, and chooses only once', async ({ page }) => {
  await beenHere(page)
  const times = atGoogle(page)
  await page.goto('/signin')
  await press(page, 'Sign in')
  await choose(page, 'esha')
  await expect(page.getByRole('alert')).toContainText('There is no record for this Google account yet')
  expect((await (await page.request.get('/api/me')).json()).user).toBeNull()
  await press(page, 'Yes, I am')
  await press(page, 'Continue with Google')
  await heading(page, 'Your light is on, Esha')
  expect(times()).toBe(1)
})

test('another account can be chosen when the first has no record', async ({ page }) => {
  await beenHere(page)
  await page.goto('/signin')
  await press(page, 'Sign in')
  await choose(page, 'bilal')
  await expect(page.getByRole('alert')).toContainText('There is no record for this Google account yet')
  await press(page, 'Use another Google account')
  await expect(page.getByRole('heading', { name: 'Choose an account' })).toBeVisible()
})

test('two windows do not end each other, and going back to Google after signing in shows no fault', async ({ page, context }) => {
  const other = await context.newPage()
  for (const one of [page, other]) { await one.goto('/signin?step=1'); await press(one, 'Yes, I am'); await press(one, 'Continue with Google'); await expect(one.getByRole('link', { name: 'chitra' })).toBeVisible() }
  await choose(page, 'chitra')
  await expect(page).toHaveURL('/me')
  await choose(other, 'chitra')
  await expect(other).toHaveURL('/me')
  await expect(other.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
})

test('a tap goes on at once, and with reduced motion there is nothing to wait for', async ({ page, browser }) => {
  const enter = async (one) => { await one.goto('/signin?step=1&next=%2Fpgs%2Fnew'); await press(one, 'Yes, I am'); await press(one, 'Continue with Google'); await choose(one, 'divya') }
  // The two waits of the arrival take a minute here, so only the tap can end it.
  await page.addInitScript(() => { const wait = window.setTimeout; window.setTimeout = (run, ms, ...rest) => wait(run, ms > 1000 && ms < 1600 ? 60_000 : ms, ...rest) })
  await enter(page)
  await expect(page.getByRole('heading', { level: 1, name: /, Divya$/ })).toBeVisible()
  await page.waitForTimeout(600)
  await accessible(page, { resize: false })
  await page.mouse.click(600, 400)
  await expect(page).toHaveURL('/pgs/new')

  const calm = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage()
  const seen = []
  await calm.exposeFunction('saw', (words) => seen.push(words))
  await calm.addInitScript(() => new MutationObserver(() => { const h = document.querySelector('h1')?.textContent; if (h) window.saw(h) }).observe(document, { childList: true, subtree: true }))
  await enter(calm)
  await expect(calm).toHaveURL('/pgs/new')
  expect(seen.filter((words) => /Divya/.test(words))).toEqual([])
})

test('the menu never says "Sign in" to somebody who is in', async ({ page }) => {
  await newStudent(page)
  let answer
  await page.route('**/api/me', async (r) => { await new Promise((done) => { answer = done }); await r.continue() })
  await page.goto('/pgs')
  await expect(page.getByRole('heading', { name: 'All 5 PGs' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  answer()
  await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible()
})

test('the sign-in is dark from its first moment, and other pages are not', async ({ page }) => {
  const first = async (path) => (await (await page.request.get(path)).text()).match(/<html[^>]*>/)[0]
  expect(await first('/signin?in=back')).toContain('background:#0B1634')
  expect(await first('/pgs')).not.toContain('background')
  await page.goto('/signin')
  await heading(page, 'Keep proof from the first day')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Compare' }).click()
  await expect(page).toHaveURL('/compare')
  expect(await page.evaluate(() => document.documentElement.style.background)).toBe('')
})
