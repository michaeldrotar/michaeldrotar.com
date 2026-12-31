# michaeldrotar.com

My site, [www.michaeldrotar.com](https://www.michaeldrotar.com): the games and tools I’ve made, each as a small world, and my experience.

```sh
npm install
npm run dev      # http://localhost:4321
npm test         # needs `npx playwright install chromium` once
npm run build    # checks the types and writes the site to dist
```

It needs the Node in [.nvmrc](.nvmrc). It’s built with [Astro](https://astro.build) and has no server of its own.

## Change something

| To change                                                            | Edit                                                                                             |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| A world, or add one: its words, clip, colors, font and what to catch | [src/data/worlds.ts](src/data/worlds.ts)                                                         |
| Jobs and skills                                                      | [src/data/resume.ts](src/data/resume.ts) and [Experience.astro](src/components/Experience.astro) |
| The resume to download                                               | [public/resume.pdf](public/resume.pdf), without a phone number or a location                     |
| Quotes                                                               | [src/data/quotes.ts](src/data/quotes.ts)                                                         |

A new font also goes in [fonts.css](src/styles/fonts.css) and [licenses.txt](public/licenses.txt). A new kind of thing to catch needs an [icon](src/data/icons.ts), a [shape and a movement](src/scripts/particles.ts) and a [sound](src/scripts/sound/effects.ts).

The clips are the same files that the sites they show play, so they are always the current ones.

## How it works

| Part                                                                        | What it does                                                                              |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [slideshow.ts](src/scripts/slideshow.ts)                                    | Knows which world is open, and goes to the next one until someone picks                   |
| [wipe.ts](src/scripts/wipe.ts)                                              | Changes the whole page behind a circle or the logo’s ribbon, with a view transition       |
| [names.ts](src/scripts/names.ts)                                            | Shows a glimpse of the world whose name is pointed at                                     |
| [toys.ts](src/scripts/toys.ts) and [particles.ts](src/scripts/particles.ts) | Catching, poking and drawing                                                              |
| [sound](src/scripts/sound)                                                  | Makes every sound and the music in the browser. Off until someone turns it on             |
| [sections.ts](src/scripts/sections.ts)                                      | The header, the quotes and [Proper Focus](https://github.com/michaeldrotar/focus-tracker) |

Everything works with a mouse, touch, keys and a controller. The arrows change worlds, Space pauses everything that moves, and M turns the sound on. With reduced motion, nothing moves until someone presses play.

## Old addresses

[vercel.json](vercel.json) sends the addresses of the site before this one to where things are now. Parallax Ascension, Parallax Duel and Riftwright used to be here, the first two as `/parallax` and `/opposition`. Browsers keep saves per address, so [moved.astro](src/pages/moved.astro) passes a player’s saves on to the game’s own site. The game takes them in its `src/moved.ts`.

Parallax Ascension and Parallax Duel have moved again since. Their saves still go to `parallax.stayputgames.com` and `opposition.stayputgames.com` first, because a player may have newer ones there, and those addresses send the player on.

## Count visits

[count.ts](src/scripts/count.ts) counts without cookies, and sends the counts to the same [PostHog](https://us.posthog.com) project as [Stay Put Games](https://github.com/michaeldrotar/stay-put-games#count-visits-and-play). `$host` tells the sites apart. [The privacy page](src/pages/privacy.astro) lists what is sent, so keep them in step.

| Event               | When                                                         |
| ------------------- | ------------------------------------------------------------ |
| `$pageview`         | A page opens                                                 |
| `site_visited`      | Someone goes on to one of the other sites. `site` says which |
| `resume_downloaded` | Someone downloads the resume                                 |

## Publishing

Merging to `main` publishes nothing. [Stay Put Games](https://github.com/michaeldrotar/stay-put-games#publishing) publishes it every night, or sooner with `npm run deploy -- michaeldrotar.com` there.

## Rights

Copyright © 2026 Michael Drotar. All rights reserved. The code is here to read, not to copy. The fonts belong to [their authors](public/licenses.txt).
