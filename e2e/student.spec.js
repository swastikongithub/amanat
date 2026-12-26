import { expect, test } from '@playwright/test'
import { PIXEL, addFile, addStay, daysAgo, leave, newStudent, pgNamed, pickPg, request, says, signIn } from './helpers.js'

const picture = (name = 'photo.png') => ({ name, mimeType: 'image/png', buffer: PIXEL })
const next = (page, name) => page.getByRole('button', { name, exact: true }).click()

test('from a PG page to a finished record, with a break in the middle', async ({ page, browser }) => {
  await page.goto(`/pgs/${await pgNamed(page, 'Test PG 2')}`)
  await page.locator('aside').getByRole('link', { name: 'I’m moving in' }).click()
  await expect(page).toHaveURL(/\/signin\?next=/)
  const student = 'student7701'
  // The page only offers a few test users, so this one signs in the same way the buttons do.
  await signIn(page, student)
  await page.goto(new URL(page.url()).searchParams.get('next'))

  await expect(page.getByText('Step 1 of 5: Your PG')).toBeVisible()
  await expect(page.getByRole('button', { name: 'PG Test PG 2, Green Valley' })).toBeVisible()
  await page.getByLabel('Room number, if you like').fill('12')
  await next(page, 'Next: money')
  await expect(page.getByText('Step 2 of 5: Money')).toBeVisible()
  await next(page, 'Next: promises')
  await expect(page.getByRole('alert')).toBeFocused()
  await expect(page.getByRole('alert')).toContainText('Type the deposit as a number, such as 14000.')
  await page.getByLabel('Deposit in rupees').fill('8500')
  await page.getByLabel('Rent each month in rupees').fill('8500')
  await page.getByRole('radio', { name: 'Cash' }).check()
  await expect(page.getByText('Cash is hard to prove later.')).toBeVisible()
  await next(page, 'Next: promises')
  await page.getByLabel('Days to return the deposit').fill('45')
  // "I have no agreement" and the promises of an agreement clear each other.
  const chosen = (name) => page.getByRole('checkbox', { name })
  await chosen('Wi-Fi').check()
  await chosen('I have no agreement').check()
  await expect(chosen('Wi-Fi')).not.toBeChecked()
  await chosen('Meals').check()
  await expect(chosen('I have no agreement')).not.toBeChecked()
  await page.getByRole('button', { name: 'Finish later' }).click()
  await says(page, 'Your record is not finished. You stopped at step 3 of 5.')

  // Another device, another day.
  const other = await (await browser.newContext()).newPage()
  await signIn(other, student)
  await other.goto('/me')
  await expect(other.getByText('₹8,500').first()).toBeVisible()
  await other.getByRole('link', { name: 'Finish my record' }).click()
  await expect(other.getByText('Step 3 of 5: What they promised')).toBeVisible()
  await expect(other.getByLabel('Days to return the deposit')).toHaveValue('45')
  await expect(other.getByRole('checkbox', { name: 'Meals' })).toBeChecked()
  await expect(other.getByRole('checkbox', { name: 'I have no agreement' })).not.toBeChecked()
  await next(other, 'Next: proof')
  await expect(other.getByRole('button', { name: 'Add proof later' })).toBeVisible()
  await other.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(other.getByText('Step 3 of 5: What they promised')).toBeVisible()
  await other.goBack()
  await expect(other.getByText('Step 4 of 5: Proof')).toBeVisible()
  await next(other, 'Add proof later')
  await expect(other.getByText('Step 5 of 5: Room photos')).toBeVisible()
  await other.locator('input[type=file]').first().setInputFiles(picture())
  await expect(other.getByRole('button', { name: 'Take another: Whole room' })).toBeVisible()
  await expect(other.getByText('1 of 5')).toBeVisible()
  await next(other, 'Finish my record')
  await says(other, 'You paid it today.')
  await expect(other.getByText('45 days after you leave', { exact: true })).toBeVisible()
  await other.context().close()
})

test('a PG is chosen by its name, by mouse or by keyboard, and what was typed before stays', async ({ page }) => {
  await newStudent(page)
  await page.goto('/me/start')
  await page.getByLabel('Room number, if you like').fill('12')
  await next(page, 'Next: money')
  await expect(page.getByRole('alert')).toBeFocused()
  await page.getByRole('alert').getByRole('link').click()
  const field = page.getByRole('button', { name: /^PG / })
  await expect(field).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.type('pg 3')
  const found = page.getByRole('dialog').getByRole('listitem').getByRole('button')
  await expect(found).toHaveCount(1)
  // Enter in the search does not send the form behind it, and opens no page.
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/me\/start$/)
  await found.focus()
  await page.keyboard.press('Enter')
  await expect(field).toHaveText('Test PG 3, Law Gate')
  await expect(field).toBeFocused()
  await expect(page.getByLabel('Room number, if you like')).toHaveValue('12')
  await pickPg(page, 'Test PG 2')
  await expect(field).toHaveText('Test PG 2, Green Valley')
  await next(page, 'Next: money')
  await expect(page.getByText('Step 2 of 5: Money')).toBeVisible()
  expect((await request(page, 'GET', '/stays')).stays[0].pg.name).toBe('Test PG 2')
})

test('numbers on a photo can be covered with a mouse or a keyboard, and are gone from the saved file', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page)
  await page.goto('/me/proof')
  // A plain white picture, so that any dark pixel must come from a cover.
  const white = Buffer.from(await page.evaluate(async () => {
    const c = new OffscreenCanvas(200, 100); const pen = c.getContext('2d'); pen.fillStyle = 'white'; pen.fillRect(0, 0, 200, 100)
    return [...new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())]
  }))
  await page.locator('input[type=file]').setInputFiles({ name: 'id.png', mimeType: 'image/png', buffer: white })
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('button', { name: 'Nothing to cover, save it' })).toBeVisible()
  const box = await sheet.locator('.cover-in').boundingBox()
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.1)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.3, { steps: 4 })
  await page.mouse.up()
  await sheet.getByRole('button', { name: 'Add a box' }).click()
  await sheet.getByRole('button', { name: /^Covered part 2/ }).focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await sheet.getByRole('button', { name: 'Save with 2 covered' }).click()
  await expect(page.getByRole('heading', { name: 'Rent agreement', level: 3 })).toBeVisible()

  const [file] = (await request(page, 'GET', `/stays/${stay}`)).stay.files
  const { url } = await request(page, 'GET', `/stays/${stay}/files/${file.id}/link`)
  const dark = await page.evaluate(async (src) => {
    const picture = await createImageBitmap(await (await fetch(src)).blob())
    const c = new OffscreenCanvas(picture.width, picture.height); const pen = c.getContext('2d'); pen.drawImage(picture, 0, 0)
    const at = (x, y) => pen.getImageData(Math.round(x * picture.width), Math.round(y * picture.height), 1, 1).data[0] < 60
    return { mouse: at(0.25, 0.2), keyboard: at(0.5, 0.58), rest: at(0.9, 0.9) }
  }, url)
  expect(dark).toEqual({ mouse: true, keyboard: true, rest: false })
})

test('an upload carries on after the connection drops', async ({ page, context }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me/proof')
  let parts = 0
  await page.route('**/uploads/*?at=*', async (route) => {
    parts++
    if (parts === 3) { await context.setOffline(true); return route.abort('internetdisconnected') }
    return route.continue()
  })
  const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(1_200_000, 65)])
  await page.locator('input[type=file]').setInputFiles({ name: 'long.pdf', mimeType: 'application/pdf', buffer: pdf })
  await expect(page.getByText('Waiting for the internet')).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '43')
  await context.setOffline(false)
  await expect(page.getByText(/^PDF, added/)).toBeVisible()
  // 5 parts, and one of them twice. Nothing started again from the beginning.
  expect(parts).toBe(6)
})

test('a file that is too big or not a picture gets a useful answer', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me/proof')
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'Agreement-scan.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(14 * 1024 * 1024) })
  await expect(page.getByRole('alert')).toContainText('Agreement-scan.pdf is too bigIt is 14.0 MB and the limit is 10 MB. Take a photo of each page instead.')
  await input.setInputFiles({ name: 'setup.pdf', mimeType: 'application/pdf', buffer: Buffer.from('MZ this is a program') })
  await expect(page.getByRole('alert')).toContainText('setup.pdf is not a file we can keep')
  await expect(page.getByText('Nothing saved yet.')).toBeVisible()
})

test('a file opens in a sheet, and deleting it can be undone', async ({ page }) => {
  await newStudent(page)
  const stay = await addStay(page)
  await addFile(page, stay, { type: 'police_form' })
  await page.goto('/me/proof')
  await page.getByRole('button', { name: 'View Police form' }).click()
  await expect(page.getByRole('dialog').getByRole('img', { name: 'Police form' })).toHaveJSProperty('complete', true)
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Delete Police form' }).click()
  await expect(page.getByText('Nothing saved yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Police form' })).toBeVisible()
})

test('the background can be changed, stays changed, and text stays readable', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me/settings')
  await page.getByRole('button', { name: 'Night' }).click()
  await expect(page.getByRole('button', { name: 'Night' })).toHaveAttribute('aria-pressed', 'true')
  await page.waitForLoadState('networkidle')
  await page.goto('/me')
  const on = () => page.locator('.am').evaluate((el) => getComputedStyle(el).getPropertyValue('--on').trim())
  await says(page, 'You paid it today.')
  expect(await on()).toBe('#FFFFFF')
  await page.goto('/me/settings')
  await page.getByRole('button', { name: 'Choose my own three colours' }).click()
  const sheet = page.getByRole('dialog')
  // Grey in the middle: neither dark nor light text reads well on it, so it must be softened.
  for (const label of ['Top', 'Middle', 'Horizon']) await sheet.getByLabel(label).fill('#777777')
  await expect(sheet.getByText('We softened these colours a little')).toBeVisible()
  await sheet.getByRole('button', { name: 'Use these colours' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'My own', exact: true })).toHaveAttribute('aria-pressed', 'true')
  // Another sky does not lose their colours.
  await page.getByRole('button', { name: 'Teal' }).click()
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Teal' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Choose my own three colours' }).click()
  await expect(sheet.getByLabel('Top')).toHaveValue('#777777')
})

test('an account can be deleted, after one clear question', async ({ page }) => {
  const student = await newStudent(page)
  await addStay(page)
  await page.goto('/me/settings')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.getByRole('button', { name: 'Keep my account' }).click()
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page).toHaveURL('/pgs')
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await signIn(page, student)
  await page.goto('/me')
  await expect(page.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
})

test('signing out is in Settings', async ({ page }) => {
  await newStudent(page)
  await page.goto('/me/settings')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await page.goto('/me/proof')
  await expect(page).toHaveURL('/signin?next=%2Fme%2Fproof')
})

test('when the record does not load, it says so and tries again', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  let broken = true
  await page.route('**/api/stays', (r) => (broken ? r.fulfill({ status: 500, json: {} }) : r.continue()))
  await page.goto('/me')
  await expect(page.getByRole('heading', { name: 'Your record did not load' })).toBeVisible()
  broken = false
  await page.getByRole('button', { name: 'Try now' }).click()
  await says(page, 'You paid it today.')
})

test.describe('the moving background', () => {
  const opened = async (page) => {
    let asked = false
    page.on('request', (r) => { if (r.url().includes('/assets/Gradient-')) asked = true })
    await newStudent(page)
    await addStay(page)
    await page.goto('/me')
    await says(page, 'You paid it today.')
    return () => asked
  }
  // The page asks for it in its first quiet moment after loading, and shows its place then. Quiet moments come one after another:
  // the third one from now is later than that, however slow the computer is.
  const never = async (page) => {
    const asked = await opened(page)
    await page.evaluate(() => new Promise((resolve) => { requestIdleCallback(() => requestIdleCallback(() => requestIdleCallback(resolve))) }))
    expect([asked(), await page.locator('.drift').count(), await page.locator('.drift .field').count()]).toEqual([false, 1, 0])
  }

  // Whether it may stay depends on the graphics card, see keepsUp() in lib/motion.test.js. This computer has none.
  test('comes on a computer, after the page can be used, and leaves with the page', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    const asked = await opened(page)
    await expect.poll(asked).toBe(true)
    await expect(page.locator('.drift')).toHaveCount(1)
    await page.getByRole('link', { name: 'Proof', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Saved proof', level: 1 })).toBeVisible()
    await expect(page.locator('.drift')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('is never downloaded on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await never(page)
  })

  test('is never downloaded with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await never(page)
  })

  test('is never downloaded with data saver', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }))
    await never(page)
  })
})

test('a student who moved on still reaches the deposit that is late', async ({ page }) => {
  await newStudent(page)
  const old = await addStay(page, { pg: 'Test PG 1', movedIn: daysAgo(300) })
  await leave(page, old, 33)
  await addStay(page, { pg: 'Test PG 2', movedIn: daysAgo(30) })
  await page.goto('/me')
  await expect(page.getByRole('heading', { level: 1, name: 'Deposit with Test PG 2' })).toBeVisible()
  const other = page.getByRole('listitem').filter({ hasText: 'Test PG 1' })
  await expect(other).toContainText('₹14,000. 3 days late')
  await other.getByRole('button', { name: 'Test PG 1' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Deposit with Test PG 1' })).toBeVisible()
  // The choice stays on every page, until they choose again.
  await page.getByRole('navigation', { name: 'My deposit' }).getByRole('link', { name: 'Refund' }).click()
  await expect(page.getByText('It is 3 days late.')).toBeVisible()
  await page.getByLabel('Which PG').selectOption('Test PG 2')
  await expect(page.getByText('This page helps once you have moved out.')).toBeVisible()
  // The link in an email opens the record that the email is about.
  await page.goto(`/me?stay=${old}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Deposit with Test PG 1' })).toBeVisible()
  // My deposit has no menu for this. It lists the other ones on the page.
  await expect(page.getByLabel('Which PG')).toHaveCount(0)
  await page.getByRole('button', { name: /Test PG 2/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Deposit with Test PG 2' })).toBeVisible()
})

test('a wrong amount can be corrected, and a record with the wrong PG deleted', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { pg: 'Test PG 1', deposit: 140000, movedIn: daysAgo(40) })
  await page.goto('/me')
  await expect(page.locator('.dep-big')).toHaveText('₹1,400')
  await page.getByRole('link', { name: 'Change my record' }).click()
  await expect(page).toHaveTitle(/^Change your record with Test PG 1/)
  await expect(page.getByText('Step 1 of 3, your record with Test PG 1')).toBeVisible()
  await next(page, 'Next: money')
  await page.getByLabel(/^Deposit/).fill('14000')
  await next(page, 'Next: promises')
  await next(page, 'Save my changes')
  await expect(page.locator('.dep-big')).toHaveText('₹14,000')

  await page.getByRole('link', { name: 'Change my record' }).click()
  await page.getByRole('button', { name: 'Delete this record' }).click()
  const sure = page.getByRole('dialog', { name: 'Delete your record with Test PG 1?' })
  await sure.getByRole('button', { name: 'Keep it' }).click()
  await expect(sure).toHaveCount(0)
  await page.getByRole('button', { name: 'Delete this record' }).click()
  await sure.getByRole('button', { name: 'Delete this record' }).click()
  await expect(page.getByRole('heading', { name: 'No deposit record yet' })).toBeVisible()
})

test('what is saved without internet waits, says so, and is sent by itself afterwards', async ({ page, context }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me/rent')
  await page.getByLabel('Rent', { exact: true }).fill('7350')
  await context.setOffline(true)
  await page.getByRole('button', { name: /^Save / }).first().click()
  await page.getByRole('button', { name: 'Save without it' }).click()
  await expect(page.getByText('You are offline. What you just saved waits here, and is sent when you are back online.')).toBeVisible()
  await expect(page.getByLabel('Rent', { exact: true })).toHaveValue('7,350')
  await context.setOffline(false)
  await expect(page.getByText(/is saved$/)).toBeVisible()
  await expect(page.getByText('You are offline.')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('listitem').filter({ hasText: '₹7,350. No proof yet' })).toBeVisible()
})

test('a save that the server refuses says so, and keeps what was typed', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me/rent')
  await page.getByLabel('Rent', { exact: true }).fill('7350')
  await page.route('**/rent/*', (r) => r.fulfill({ status: 500, json: { error: { code: 'server' } } }))
  await page.getByRole('button', { name: /^Save / }).first().click()
  await page.getByRole('button', { name: 'Save without it' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'It was not saved. What you typed is still here.' })).toBeVisible()
  await expect(page.getByLabel('Rent', { exact: true })).toHaveValue('7,350')
})

test('a student can keep files longer than 24 months', async ({ page }) => {
  await newStudent(page)
  await page.goto('/me/settings')
  const files = page.getByRole('radiogroup', { name: 'My files after a case is closed' })
  await expect(files.getByRole('radio', { name: 'Delete after 24 months' })).toBeChecked()
  await files.getByRole('radio', { name: 'Keep longer' }).check()
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(files.getByRole('radio', { name: 'Keep longer' })).toBeChecked()
})

test('a phone finds the other pages below My deposit, a computer has them in its tabs', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  const list = page.getByRole('navigation', { name: 'The rest of your record' })
  await page.setViewportSize({ width: 390, height: 700 })
  for (const [name, title] of [['Rent', 'Rent'], ['Proof', 'Saved proof'], ['Leaving', 'Leaving the PG']]) {
    await page.goto('/me')
    await list.getByRole('link', { name, exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/me')
  await expect(page.getByRole('heading', { name: 'Your dates' })).toBeVisible()
  await expect(list).toBeHidden()
})

test('an answer that was not saved goes back to the old one, and says so', async ({ page }) => {
  await newStudent(page)
  await page.goto('/me/settings')
  const rent = page.getByRole('radiogroup', { name: 'Remind me about rent' })
  await page.route('**/api/me/settings', (r) => r.fulfill({ status: 500, json: { error: { code: 'server' } } }))
  await rent.getByRole('radio', { name: 'Never' }).check()
  await expect(page.getByRole('alert')).toHaveText('That was not saved. Try again.')
  await expect(rent.getByRole('radio', { name: 'On the 5th' })).toBeChecked()
})

test('in Settings no light rises in the two answers under the mouse', async ({ page }) => {
  await newStudent(page)
  await page.goto('/me/settings')
  const pair = page.getByRole('radiogroup', { name: 'Remind me about rent' }).locator('.pair')
  await pair.scrollIntoViewIfNeeded()
  const before = await pair.screenshot({ animations: 'allow' })
  await pair.locator('.half').last().hover()
  await page.waitForTimeout(400) // longer than the light needs to rise
  expect((await pair.screenshot({ animations: 'allow' })).equals(before)).toBe(true)
})

test('“Finish later” keeps every field that is right, also when another one is missing', async ({ page }) => {
  await newStudent(page)
  const { id } = await request(page, 'POST', '/stays', { building: await pgNamed(page, 'Test PG 1'), movedIn: daysAgo(10) })
  await page.goto('/me/start')
  await expect(page.getByRole('link', { name: 'My deposit' }).first()).toHaveAttribute('aria-current', 'page')
  await page.getByLabel('Deposit in rupees').fill('9000')
  await page.getByRole('radio', { name: 'Cash' }).check()
  await page.getByRole('button', { name: 'Finish later' }).click()
  await says(page, 'Your record is not finished. You stopped at step 2 of 5.')
  expect((await request(page, 'GET', `/stays/${id}`)).stay).toMatchObject({ deposit: 900000, depositHow: 'cash', step: 2, finished: false })
})

test('a new day of moving in stays before the notice and the last day', async ({ page }) => {
  await newStudent(page)
  const id = await addStay(page, { movedIn: daysAgo(100) })
  await leave(page, id, 30)
  await page.goto(`/me/start?edit=${id}&step=1`)
  const day = page.locator('#movedIn')
  await day.fill(daysAgo(29))
  await page.getByRole('button', { name: 'Next: money' }).click()
  await expect(day).toHaveAccessibleDescription(/^You gave notice or moved out on .+ Choose a day before that\.$/)
  await day.fill(daysAgo(90))
  await page.getByRole('button', { name: 'Next: money' }).click()
  await expect(page.getByRole('heading', { name: 'How much deposit did you pay?' })).toBeVisible()
  expect((await request(page, 'GET', `/stays/${id}`)).stay.movedIn).toBe(daysAgo(90))
})

test('a photo that fails after its sheet was closed says so', async ({ page }) => {
  await newStudent(page)
  await addStay(page)
  await page.goto('/me/photos')
  await page.getByRole('button', { name: 'Add photos' }).click()
  let fail
  await page.route('**/uploads', async (r) => { await new Promise((resolve) => { fail = resolve }); await r.fulfill({ status: 500, json: { error: { code: 'server' } } }) })
  await page.getByRole('dialog').locator('input[type=file]').first().setInputFiles(picture())
  await expect.poll(() => !!fail).toBe(true)
  await page.getByRole('button', { name: 'Close' }).click()
  fail()
  await expect(page.getByText('Not saved: Whole room. Add it again.')).toBeVisible()
})

test('changing a record does not leave with a wrong field, and says which one it is', async ({ page }) => {
  await newStudent(page)
  const id = await addStay(page)
  await page.goto(`/me/start?edit=${id}&step=2`)
  await page.getByLabel('Deposit in rupees').fill('15000')
  await page.getByLabel('Rent each month in rupees').fill('')
  await page.getByRole('button', { name: 'Save and leave' }).click()
  await expect(page.getByRole('alert')).toContainText('Type the rent as a number, such as 7000.')
  await expect(page.getByLabel('Deposit in rupees')).toHaveValue('15,000')
  await page.getByLabel('Rent each month in rupees').fill('7500')
  await page.getByRole('button', { name: 'Save and leave' }).click()
  await expect(page).toHaveURL('/me')
  expect((await request(page, 'GET', `/stays/${id}`)).stay).toMatchObject({ deposit: 1500000, rent: 750000 })
})

test('a page stays when the account cannot be read again', async ({ page }) => {
  await newStudent(page)
  await page.goto('/me/settings')
  await expect(page.getByRole('heading', { name: 'The sky on My deposit' })).toBeVisible()
  let asked = 0
  await page.route('**/api/me', (r) => { asked++; return r.fulfill({ status: 500, json: {} }) })
  await page.getByRole('radiogroup', { name: 'Remind me about rent' }).getByRole('radio', { name: 'Never' }).check()
  // The first try, and one more.
  await expect.poll(() => asked).toBe(2)
  await page.waitForTimeout(300)
  await expect(page.getByRole('heading', { name: 'The sky on My deposit' })).toBeVisible()
  await expect(page.getByText('This page did not load')).toHaveCount(0)
})
