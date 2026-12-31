import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { WORLDS } from '../src/data/worlds'

const names = WORLDS.map(({ name }) => name)
const name = (page: Page, text: string) =>
  page.getByRole('button', { name: text, exact: true })
const visit = (page: Page) => page.getByRole('link', { name: 'Visit the site' })
const world = (page: Page, text: string) =>
  expect(visit(page)).toHaveAccessibleName(
    `Visit the site: ${text} (opens in a new tab)`,
  )

test.beforeEach(async ({ context }) => {
  // The clips come from the live sites, and nothing here depends on them.
  await context.route(/stayputgames|gettabby|properfocus/, (route) =>
    route.abort(),
  )
})

test.describe('with motion', () => {
  test.beforeEach(({ page }) => page.goto('/').then(() => {}))

  test('goes on to the next world by itself until it is paused', async ({
    page,
  }) => {
    await world(page, names[0]!)
    await expect(name(page, names[1]!)).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: 10_000 },
    )
    await page.keyboard.press('Space')
    await expect(
      page.getByRole('button', { name: 'Play all motion' }),
    ).toBeVisible()
    await page.waitForTimeout(7000)
    await world(page, names[1]!)
  })

  test('the arrows go both ways, from anywhere on the page', async ({
    page,
  }) => {
    await page.getByRole('link', { name: 'Contact' }).click()
    await page.keyboard.press('ArrowLeft')
    await world(page, names.at(-1)!)
    await page.keyboard.press('ArrowRight')
    await world(page, names[0]!)
    await expect(visit(page)).toHaveAttribute('href', WORLDS[0]!.url)
  })

  test('catches something in every world', async ({ page }) => {
    for (const { name: text, toy } of WORLDS) {
      await name(page, text).click()
      await world(page, text)
      await expect(page.locator('html')).not.toHaveClass(/wipe/)
      await page
        .getByRole('button', { name: `Catch the ${toy.kind}` })
        .click({ force: true }) // it never stands still
      await expect(
        page.getByRole('button', { name: `${text}: ${toy.kind}, caught` }),
      ).toBeVisible()
    }
    await expect(page.getByText('You caught them all')).toBeVisible()
  })

  test('dragging through the thing to catch catches it', async ({ page }) => {
    const box = (await page
      .getByRole('button', { name: 'Catch the star' })
      .boundingBox())!
    const y = box.y + box.height / 2
    await page.mouse.move(box.x - 200, y)
    await page.mouse.down()
    await page.mouse.move(box.x + 200, y)
    await expect(page.getByText('1 of 8 caught.').first()).toBeAttached()
  })

  test('sound is off until someone asks for it', async ({ page }) => {
    const sound = page.locator('#sound')
    await expect(sound).toHaveAccessibleName('Turn sound on')
    await page.keyboard.press('m')
    await expect(sound).toHaveAccessibleName('Mute')
    await sound.click()
    await expect(sound).toHaveAccessibleName('Turn sound on')
  })

  test('header links move focus along', async ({ page }) => {
    await page.getByRole('link', { name: 'Experience' }).press('Enter')
    await expect(
      page.getByRole('heading', { name: 'Experience' }),
    ).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(
      page.getByRole('link', { name: 'Download my resume' }),
    ).toBeFocused()
  })
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('stays put, and still changes when asked', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(7000)
    await world(page, names[0]!)
    await name(page, 'Tabby').click()
    await world(page, 'Tabby')
  })

  test('is accessible in every world', async ({ page }) => {
    await page.goto('/')
    for (const text of names) {
      await name(page, text).click()
      await world(page, text)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations, text).toEqual([])
    }
  })

  for (const path of ['/privacy', '/404'])
    test(`${path} is accessible`, async ({ page }) => {
      await page.goto(path)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations).toEqual([])
    })
})

test('fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const path of ['/', '/privacy']) {
    await page.goto(path)
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    )
    expect(width).toBe(320)
  }
})
