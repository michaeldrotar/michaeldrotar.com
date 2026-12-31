import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const OLD = 'https://www.michaeldrotar.com'

for (const game of ['parallax', 'riftwright', 'opposition'])
  test(`${game}'s old address brings its saves to the new one`, async ({
    page,
    context,
  }) => {
    const moved = await readFile('dist/moved.html', 'utf8')
    await context.route(`${OLD}/**`, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: route.request().url().includes('/setup') ? '' : moved,
      }),
    )
    await context.route(`https://${game}.stayputgames.com/**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: 'The game' }),
    )

    await page.goto(`${OLD}/${game}/play?a=1#b`)
    await expect(page).toHaveURL(`https://${game}.stayputgames.com/play?a=1#b`)

    const saves = { [`${game}.save`]: '{"name":"Zoë ✨"}', [`${game}:2`]: 'b' }
    await page.goto(`${OLD}/setup`)
    await page.evaluate(
      (all) => {
        for (const [key, value] of Object.entries(all))
          localStorage.setItem(key, value)
      },
      {
        ...saves,
        [`${game}.save:bak`]: 'a backup',
        [`${game}.window`]: 'this one',
        [`${game}s`]: 'another game',
      },
    )
    await page.goto(`${OLD}/${game}#b`)
    await expect(page).toHaveURL(/#moved=/)
    expect(new URL(page.url()).origin).toBe(`https://${game}.stayputgames.com`)
    // The games only trust saves that come from the old address.
    expect(await page.evaluate(() => document.referrer)).toBe(`${OLD}/`)
    const [sent, end] = page.url().split('#moved=')[1]!.split('#')
    expect(JSON.parse(Buffer.from(sent!, 'base64').toString())).toEqual(saves)
    expect(end).toBe(game === 'riftwright' ? undefined : 'b')
  })
