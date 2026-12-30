import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { addStay, daysAgo, leave, newStudent, signIn } from './helpers.js'

test('the links of a student never lie on the header', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(141) })
  for (const path of ['/me', '/me/rent']) {
    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0)
      const [header, links, title] = await Promise.all(['.head', '.stu', 'h1'].map((part) => page.locator(part).first().boundingBox()))
      // On My deposit a phone has no room for them on the sky. They stand further down, as a list.
      expect([path, width, !links]).toEqual([path, width, path === '/me' && width === 390])
      if (links) expect([links.y >= header.y + header.height, title.y >= links.y + links.height]).toEqual([true, true])
    }
  }
})

test('the header and the bar of the browser follow the sky, and are white elsewhere', async ({ page }) => {
  const bar = () => page.locator('meta[name=theme-color]').getAttribute('content')
  await newStudent(page)
  await leave(page, await addStay(page, { movedIn: daysAgo(300) }), 33)
  await page.goto('/me')
  await expect.poll(bar).toMatch(/^#130D1D$/i)
  await expect(page.locator('.head')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect.poll(bar).toBe('#FFFFFF')
  await expect(page.locator('.head')).toHaveCSS('color', 'rgb(18, 22, 29)')
})

test('Search finds a PG by name from any page, and keeps what was typed', async ({ page }) => {
  await page.goto('/help')
  const button = page.getByRole('button', { name: 'Search' })
  await button.click()
  const sheet = page.getByRole('dialog', { name: 'Find a PG by name' })
  await expect(sheet.getByRole('searchbox')).toBeFocused()
  await page.keyboard.type('pg 2')
  await expect(sheet.getByRole('link', { name: /^Test PG 2/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sheet.getByRole('searchbox')).toHaveValue('pg 2')
  await sheet.getByRole('link', { name: /^Test PG 2/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test PG 2' })).toBeVisible()
  await expect(sheet).toHaveCount(0)
})

test('a button that is not ready says why, and a press sends nothing', async ({ page }) => {
  await signIn(page, 'admin', { staff: true })
  await page.goto('/staff/messages')
  await page.getByRole('button', { name: /^First request in English/ }).click()
  const save = page.getByRole('dialog').getByRole('button', { name: 'Save' })
  await expect(save).toHaveAccessibleDescription('First change the words.')
  const sent = []
  page.on('request', (r) => r.method() !== 'GET' && sent.push(r.url()))
  // It can still be reached and pressed, so that everyone can find out why.
  await save.press('Enter')
  await save.click({ force: true })
  await expect(save).toHaveAttribute('aria-disabled', 'true')
  expect(sent).toEqual([])
})

test('the message with Undo stays 6 seconds, and longer while someone points at it', async ({ page }) => {
  await newStudent(page)
  await addStay(page, { movedIn: daysAgo(40) })
  await page.clock.install()
  await page.goto('/me/rent')
  await page.getByRole('button', { name: /^Save / }).first().click()
  await page.getByRole('button', { name: 'Save without it' }).click()
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeVisible()
  await undo.hover()
  await page.clock.runFor(20_000)
  await expect(undo).toBeVisible()
  await page.mouse.move(5, 5)
  await page.clock.runFor(5_500)
  await expect(undo).toBeVisible()
  await page.clock.runFor(1_000)
  await expect(undo).toHaveCount(0)
})

test.describe('a sheet under a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('goes back after a small pull, leaves after a flick or a tap outside, and keeps what was typed', async ({ page }) => {
    await newStudent(page)
    await addStay(page, { movedIn: daysAgo(70), photos: true })
    await page.goto('/me')
    const open = () => page.getByRole('button', { name: /^Save / }).first().tap()
    const sheet = page.getByRole('dialog')
    const amount = sheet.getByRole('textbox', { name: / rent in rupees$/ })
    const place = async () => Math.round((await sheet.boundingBox()).y)
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 150, y }] })

    await open()
    await amount.fill('7350')
    await sheet.getByRole('heading').first().tap()
    await expect.poll(async () => { const now = await place(); await page.waitForTimeout(60); return now === await place() }).toBe(true)
    const top = await place()
    await touch('touchStart', top + 30)
    for (let y = 0; y <= 90; y += 15) await touch('touchMove', top + 30 + y)
    await expect.poll(place).toBeGreaterThan(top + 50)
    await page.waitForTimeout(120) // a finger that stops first has no speed
    await touch('touchEnd')
    await expect.poll(place).toBe(top)

    await touch('touchStart', top + 30)
    // Large steps: each one waits for a picture, and a computer without a graphics card would turn a flick into a slow pull.
    for (let y = 0; y <= 120; y += 40) await touch('touchMove', top + 30 + y)
    await touch('touchEnd')
    await expect(sheet).toHaveCount(0)

    await open()
    await expect(amount).toHaveValue('7,350')
    await page.touchscreen.tap(150, 20)
    await expect(sheet).toHaveCount(0)
  })
})

test('a page that cannot load without internet says so, and blames nobody', async ({ page, context }) => {
  await page.goto('/pgs')
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await page.getByRole('link', { name: 'How it works' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'You are offline' })).toBeVisible()
  await expect(page.getByText('Connect to the internet, then try again.')).toBeVisible()
})

// Every shared part stands at /parts. It is only there when PARTS=true was set for the build, see vite.config.js.
test.describe('the shared parts', () => {
  const INK = 'rgb(18, 22, 29)'
  const NIGHT = 'rgb(11, 22, 52)'
  const WARM = 'rgb(255, 230, 190)'
  const open = async (page) => {
    await page.goto('/parts')
    await expect(page.getByRole('heading', { level: 1, name: /^Light on glass/ })).toBeVisible()
  }
  const place = (page, name) => page.getByRole('region', { name, exact: true })
  const look = (thing) => thing.evaluate((el) => {
    const { backgroundColor, color, boxShadow, outlineColor, outlineOffset } = getComputedStyle(el)
    return { back: backgroundColor, words: color, around: boxShadow, outline: outlineColor, gap: outlineOffset }
  })
  // The key that goes to the next control, from the one before it: that is how a keyboard arrives.
  const tabTo = async (page, thing) => { await thing.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await expect(thing).toBeFocused() }

  test('the Tab key turns a control to dark glass on white and to light on a sky, without a ring', async ({ page }) => {
    await open(page)
    const looks = { 'On white': [INK, WARM], 'On a sky': [WARM, NIGHT], 'On a light sky': [INK, WARM], 'On a piece of the night': [WARM, NIGHT] }
    for (const [name, [back, words]] of Object.entries(looks)) {
      for (const control of [['button', 'Main'], ['button', 'Quiet'], ['button', 'Compare'], ['link', 'See all 12 deposits']]) {
        const thing = place(page, name).getByRole(control[0], { name: control[1], exact: true })
        await tabTo(page, thing)
        // At once: no waiting here.
        expect([name, control[1], await look(thing)]).toEqual([name, control[1], { back, words, around: `${back} 0px 0px 0px 4px`, outline: 'rgba(0, 0, 0, 0)', gap: '0px' }])
      }
    }
  })

  test('words with an arrow, a row and a chosen answer show the same dark glass', async ({ page }) => {
    await open(page)
    const white = place(page, 'On white')
    const words = white.getByRole('link', { name: 'What we keep' })
    await tabTo(page, words)
    expect(await look(words)).toMatchObject({ back: INK, words: WARM, around: `${INK} 0px 0px 0px 8px` })
    const row = page.getByRole('link', { name: /^Nothing came back/ })
    const list = await row.locator('xpath=..').boundingBox()
    await tabTo(page, row)
    expect(await look(row)).toMatchObject({ back: INK, words: WARM })
    const box = await row.boundingBox()
    expect([Math.round(list.x - box.x), Math.round(box.width - list.width)]).toEqual([12, 24])
    const chosen = white.getByRole('radio', { name: 'UPI' })
    await tabTo(page, chosen)
    expect(await look(chosen.locator('xpath=..'))).toMatchObject({ back: INK, words: WARM, around: `${INK} 0px 0px 0px 4px` })
  })

  test('a picture that opens something keeps its colours and gets a dark edge without a gap', async ({ page }) => {
    await open(page)
    const pictures = page.getByRole('region', { name: 'Pictures that open something' })
    for (const [name, edge] of [['Test PG on Dawn', INK], ['Test PG on Night', INK], ['Test PG on Plum', WARM]]) {
      const picture = pictures.getByRole('button', { name })
      const words = picture.getByText(name)
      const before = (await look(words)).words
      await tabTo(page, picture)
      expect([name, await look(picture)]).toMatchObject([name, { back: 'rgba(0, 0, 0, 0)', around: `${edge} 0px 0px 0px 4px` }])
      expect([before, (await look(words)).words]).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)'])
    }
  })

  test('the four counts are read as sentences, and a kind with nothing says 0', async ({ page }) => {
    await open(page)
    const counts = page.getByRole('list').filter({ hasText: 'in part' })
    await expect(counts.getByRole('listitem')).toHaveText(['7 on time', '2 late', '1 in part', '0 nothing'])
  })

  test('in a piece of the night a field stays white, and everything in it can be read', async ({ page }) => {
    await open(page)
    const field = page.getByRole('region', { name: 'On a piece of the night' }).getByLabel('Name of the PG')
    expect(await look(field)).toMatchObject({ back: 'rgb(255, 255, 255)', words: INK })
    const sign = page.locator('.night .pre>:first-child').first()
    expect((await look(sign)).words).toBe(INK)
  })

  // Swastik, 26 December 2026: no yellow under the mouse, anywhere.
  test('clear glass opens around the words under the mouse, never warm light, and turns round halfway', async ({ page }) => {
    await open(page)
    const layer = (thing) => thing.evaluate((el) => {
      const { backgroundColor, opacity, clipPath } = getComputedStyle(el, '::before')
      return { glass: backgroundColor, seen: Number(opacity), clip: clipPath, words: getComputedStyle(el).color }
    })
    for (const [name, glass, words] of [['On white', 'rgba(18, 22, 29, 0.07)', INK], ['On a sky', 'rgba(255, 255, 255, 0.14)', 'rgb(255, 255, 255)'], ['On a light sky', 'rgba(11, 22, 52, 0.08)', INK]]) {
      const thing = place(page, name).getByRole('button', { name: 'Compare', exact: true })
      expect((await layer(thing)).seen).toBe(0)
      await thing.hover()
      await expect.poll(async () => (await layer(thing)).seen).toBe(1)
      expect([name, await layer(thing)]).toMatchObject([name, { glass, words }])
      await page.mouse.move(2, 2)
      await expect.poll(async () => (await layer(thing)).seen).toBe(0)
    }
    // Away again before it is open: it goes back from where it is, without a jump.
    const thing = place(page, 'On white').getByRole('button', { name: 'Compare', exact: true })
    const seen = await thing.evaluate(async (el) => {
      const now = () => Number(getComputedStyle(el, '::before').opacity)
      const frame = () => new Promise((done) => requestAnimationFrame(done))
      el.style.setProperty('--open', 1)
      while (now() < 0.3) await frame()
      const before = now()
      el.style.setProperty('--open', 0)
      const after = now()
      await frame()
      const steps = [before, after]
      while (now() > 0) { steps.push(now()); await frame() }
      return steps
    })
    expect(Math.abs(seen[1] - seen[0])).toBeLessThan(0.05)
    expect(seen.slice(1).every((v, i, all) => !i || v <= all[i - 1])).toBe(true)
  })

  test('a mouse and a finger never show the look of the keyboard', async ({ page }) => {
    await open(page)
    const white = place(page, 'On white')
    for (const name of ['Main', 'Quiet', 'Compare']) {
      const thing = white.getByRole('button', { name, exact: true })
      await thing.click()
      await expect(thing).toBeFocused()
      expect([name, (await look(thing)).back === INK]).toEqual([name, false])
    }
    await white.getByRole('radio', { name: 'Bank' }).click()
    await expect.poll(() => white.getByRole('radio', { name: 'Bank' }).locator('xpath=..').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(255, 255, 255)')
  })

  test('while someone writes, a field has an ink edge and nothing in it moves', async ({ page }) => {
    await open(page)
    const field = place(page, 'On white').getByLabel('Name of the PG')
    await field.scrollIntoViewIfNeeded()
    const before = await field.boundingBox()
    await field.click()
    const { backgroundColor, boxShadow, outlineColor } = await field.evaluate((el) => ({ ...Object.fromEntries(['backgroundColor', 'boxShadow', 'outlineColor'].map((key) => [key, getComputedStyle(el)[key]])) }))
    expect([backgroundColor, outlineColor]).toEqual(['rgb(255, 249, 238)', 'rgba(0, 0, 0, 0)'])
    expect(boxShadow).toBe(`${INK} 0px 0px 0px 1.5px inset`)
    expect(await field.boundingBox()).toEqual(before)
  })

  test('two answers work with the arrow keys, and the dark half stands under the chosen one', async ({ page }) => {
    await open(page)
    const both = place(page, 'On white').getByRole('radiogroup', { name: 'Remind me about rent' })
    const [on, never] = [both.getByRole('radio', { name: 'On the 5th' }), both.getByRole('radio', { name: 'Never' })]
    const half = (answer) => answer.evaluate((el) => new DOMMatrix(getComputedStyle(el.parentElement, '::after').transform).e)
    await expect(on).toBeChecked()
    await tabTo(page, on)
    await page.keyboard.press('ArrowRight')
    await expect(never).toBeChecked()
    // With the keyboard it is there at once.
    expect([await half(never), await half(on) > 40]).toEqual([0, true])
    await page.keyboard.press('ArrowLeft')
    await expect(on).toBeChecked()
    await never.click()
    await expect(never).toBeChecked()
    await expect.poll(() => half(never)).toBe(0)
  })

  test('on a phone both answers are equally wide, under their question', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 })
    await open(page)
    const both = place(page, 'On white').getByRole('radiogroup', { name: 'Keep my files longer' })
    const [question, first, second] = await Promise.all([both.getByText('Keep my files longer'), both.locator('label').first(), both.locator('label').last()].map((x) => x.boundingBox()))
    expect(Math.abs(first.width - second.width)).toBeLessThan(1)
    expect(Math.min(first.height, second.height)).toBeGreaterThanOrEqual(44)
    expect(first.y).toBeGreaterThan(question.y + question.height)
    expect(first.width + second.width).toBeGreaterThan(345)
  })

  test('nothing gets wider when it is chosen', async ({ page }) => {
    await open(page)
    const white = place(page, 'On white')
    const sizes = () => white.locator('.choices label, [role=radiogroup] label, button[aria-pressed]').evaluateAll((all) => all.map((el) => el.offsetWidth))
    const before = await sizes()
    for (const answer of [['radio', 'Bank'], ['checkbox', 'Laundry'], ['radio', 'Never']]) await white.getByRole(answer[0], { name: answer[1] }).click()
    await white.getByRole('button', { name: 'Looks right' }).click()
    await expect(white.getByRole('checkbox', { name: 'Laundry' })).toBeChecked()
    expect(await sizes()).toEqual(before)
  })

  test('a button that works keeps its name and its size, and cannot be pressed twice', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    const save = page.getByRole('button', { name: 'Save my rent' })
    await save.scrollIntoViewIfNeeded()
    const before = await save.boundingBox()
    await save.click()
    await expect(save).toHaveAttribute('aria-busy', 'true')
    expect(await save.boundingBox()).toEqual(before)
    // Without motion it is simply filled.
    await expect(save.locator('.lit')).toHaveCSS('clip-path', 'inset(0px)')
    await expect(save.locator('.lit')).toHaveCSS('color', INK)
    await expect(save).not.toHaveAttribute('aria-busy', 'true')
    await expect(save.locator('.lit')).toHaveCount(0)
  })

  test('a day shows that someone is in it, at every stop of the Tab key, also on the calendar sign', async ({ page }) => {
    await open(page)
    for (const name of ['The day you left', 'A day']) {
      const field = page.getByLabel(name, { exact: true }).last()
      await field.focus()
      await page.keyboard.press('Shift+Tab')
      let stops = 0
      for (await page.keyboard.press('Tab'); await field.evaluate((el) => el === document.activeElement); await page.keyboard.press('Tab')) {
        const { back, around } = await look(field)
        expect([name, ++stops, back, around, await field.evaluate((el) => getComputedStyle(el).opacity)]).toEqual([name, stops, 'rgb(255, 249, 238)', `${INK} 0px 0px 0px 1.5px inset`, '1'])
      }
      // Day, month, year and the sign.
      expect([name, stops]).toEqual([name, 4])
    }
  })

  test('two answers are never cut, on the smallest phone and with text at 200%', async ({ page }) => {
    // The words of each answer, and the pane that they stand in.
    const cut = (answers) => answers.evaluateAll((all) => all.map((el) => {
      const [pane, words] = [el.getBoundingClientRect(), el.lastElementChild.getBoundingClientRect()]
      return words.left < pane.left + 6 || words.right > pane.right - 6 || words.top < pane.top || words.bottom > pane.bottom || pane.right > innerWidth
    }))
    for (const [width, size] of [[390, 100], [320, 100], [390, 200], [320, 200]]) {
      await page.setViewportSize({ width, height: 640 })
      await open(page)
      await page.evaluate((s) => { document.documentElement.style.fontSize = `${s}%` }, size)
      const equal = place(page, 'On white').getByRole('group', { name: 'Is it as it was?' }).locator('label')
      const pair = place(page, 'On white').getByRole('radiogroup', { name: 'Keep my files longer' }).locator('label')
      expect([width, size, await cut(equal), await cut(pair)]).toEqual([width, size, [false, false], [false, false]])
      const [first, second] = await equal.evaluateAll((all) => all.map((el) => el.offsetWidth))
      expect([width, size, Math.abs(first - second) <= 1]).toEqual([width, size, true])
    }
  })

  for (const how of ['mouse', 'finger']) {
    test.describe(`with a ${how}`, () => {
      if (how === 'finger') test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true })
      test('a press on its words chooses one of several, and takes it back', async ({ page }) => {
        await open(page)
        const laundry = place(page, 'On white').getByRole('checkbox', { name: 'Laundry' })
        const words = laundry.locator('xpath=../span')
        for (const now of [true, false, true]) {
          await words.scrollIntoViewIfNeeded()
          const { x, y, width, height } = await words.boundingBox()
          await (how === 'finger' ? page.touchscreen.tap(x + width / 2, y + height / 2) : page.mouse.click(x + width / 2, y + height / 2))
          await expect(laundry).toBeChecked({ checked: now })
        }
      })
    })
  }

  test('a table that scrolls sideways shows with its first line that the arrow keys move it', async ({ page }) => {
    await open(page)
    const table = page.getByRole('region', { name: 'Test payments' })
    const head = table.getByRole('columnheader', { name: 'Month' })
    expect((await look(head)).back).not.toBe(INK)
    await tabTo(page, table)
    expect(await look(head)).toMatchObject({ back: INK, words: WARM, around: `${INK} -12px 0px 0px 0px` })
    expect(await look(table)).toMatchObject({ around: 'none', outline: 'rgba(0, 0, 0, 0)' })
  })

  test('every named part of the page has a name of its own', async ({ page }) => {
    await open(page)
    const { violations } = await new AxeBuilder({ page }).withRules(['landmark-unique']).analyze()
    expect(violations.flatMap((v) => v.nodes.map((n) => n.target.join()))).toEqual([])
  })
})

test('where the browser drops a closed sheet at once, as Safari and Firefox do, it still moves away and holds nothing up', async ({ page }) => {
  await page.addInitScript(() => { const real = CSS.supports.bind(CSS); CSS.supports = (...a) => a[0] !== 'overlay' && real(...a) })
  await page.goto('/parts')
  // Slow, so that there is time to look.
  await page.addStyleTag({ content: '.sheet:not([open]),.sheet:not([open])::backdrop{transition-duration:1.5s!important}' })
  const opener = page.getByRole('button', { name: 'Open a sheet' })
  const box = page.locator('dialog[aria-label^="December"]')
  const state = () => box.evaluate((el) => ({ open: el.open, popover: el.getAttribute('popover'), seen: getComputedStyle(el).display !== 'none' }))
  await opener.click()
  await expect(box).toHaveCSS('opacity', '1')
  await page.keyboard.press('Escape')
  await expect.poll(state).toEqual({ open: false, popover: 'manual', seen: true })
  await expect(opener).toBeFocused()
  // Halfway out, the page already takes the click, and the sheet comes back from where it was.
  await opener.click({ timeout: 1000 })
  await expect.poll(state).toEqual({ open: true, popover: null, seen: true })
  await expect(box).toHaveCSS('opacity', '1')
  await page.keyboard.press('Escape')
  await expect.poll(state).toEqual({ open: false, popover: 'manual', seen: true })
  await expect.poll(state).toEqual({ open: false, popover: null, seen: false })
})

test.describe('how a sheet leaves on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const pull = (box) => box.evaluate(async (el) => {
    const send = (type, y) => {
      const e = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [{ clientX: 150, clientY: y }] })
      el.querySelector('h2').dispatchEvent(e)
    }
    send('touchstart', 300)
    for (const y of [301, 330, 360, 390, 420]) { send('touchmove', y); await new Promise((done) => setTimeout(done, 30)) }
    send('touchmove', 450)
    send('touchend')
    // Every picture on its way out: how far down the sheet is, and how much of the dark is left.
    const seen = []
    const rest = innerHeight - el.offsetHeight
    for (;;) {
      await new Promise(requestAnimationFrame)
      if (getComputedStyle(el).display === 'none') return seen
      if (!el.open) seen.push([(el.getBoundingClientRect().top - rest) / el.offsetHeight, +getComputedStyle(el, '::backdrop').opacity])
    }
  })

  test('after a swipe the dark leaves with the sheet, as far as the sheet has gone', async ({ page }) => {
    await page.goto('/parts')
    const box = page.locator('dialog[aria-label^="December"]')
    await page.getByRole('button', { name: 'Open a sheet' }).tap()
    await expect(box).toHaveCSS('transform', 'none')
    const seen = await pull(box)
    expect(seen.length).toBeGreaterThan(2)
    for (const [gone, dark] of seen) expect(Math.abs(1 - gone - dark), `${gone} down, ${dark} dark`).toBeLessThan(0.1)
  })
})

for (const [size, viewport] of [['phone', { width: 390, height: 844 }], ['computer', { width: 1440, height: 900 }]]) {
  test(`with reduced motion a sheet fades in its place, on a ${size}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(viewport)
    await page.goto('/parts')
    const box = page.locator('dialog[aria-label^="December"]')
    await box.evaluate((el) => {
      window.seen = { open: new Set(), shut: new Set() }
      el.addEventListener('transitionrun', (e) => { if (e.target === el && !e.pseudoElement) window.seen[el.open ? 'open' : 'shut'].add(e.propertyName).add(`at ${getComputedStyle(el).transform}`) })
    })
    const seen = (when) => page.evaluate((k) => [...window.seen[k]].filter((x) => !['overlay', 'display'].includes(x)).sort(), when)
    await page.getByRole('button', { name: 'Open a sheet' }).click()
    await expect(box).toHaveCSS('opacity', '1')
    expect(await seen('open')).toEqual(['at none', 'opacity'])
    await page.keyboard.press('Escape')
    await expect(box).toBeHidden()
    expect(await seen('shut')).toEqual(['at none', 'opacity'])
  })
}
