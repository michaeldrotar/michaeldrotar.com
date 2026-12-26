# Parallax

An idle game that starts as Pong in the dark and takes about a year to reach what comes after a star. It runs in the browser on desktop and phone, and saves up the time it is closed for the player to spend.

## Run

```sh
npm install
npm run dev    # http://localhost:5291/parallax and /parallax/play
```

`npm run build` writes the front page and the game to `../public/parallax`, which the website serves at [/parallax](https://www.michaeldrotar.com/parallax). `npm start` previews that build at the local address above.

## Preview any moment

Add `?dev` to the game's address for a bar that jumps between phases, or go straight to one: [`/parallax/play?dev&phase=7&at=0.6`](http://localhost:5291/parallax/play?dev&phase=7&at=0.6) is the seventh phase, 60% of the way through. Previews keep their own save.

## Controls

Mouse, touch and keyboard can each do everything. Arrow keys or WASD play the scene, move between stars, and move between the controls of a panel; Enter or Space presses. `E` opens the sky, `R` the build panel and `H` the guide, which lists the rest. Settings can stop the mouse from steering the paddle.

## Phases

| | Phase | Begins | The player's part |
| --- | --- | --- | --- |
| 1 | The Dark | at once | Meet the ball |
| 2 | The Court | 2 minutes | Reach the ball, tire, recover, score, find the first motes |
| 3 | The Rally | 10 minutes | Keep the ball going together, through motes |
| 4 | The Loop | 20 minutes | Arrange beats into a loop, bend the balls with gravity |
| 5 | The Reactor | 3 days | Build a ring of segments and set its drive |
| 6 | The Gathering | 3 weeks | Grow matter by kind, time each collapse |
| 7 | The Sphere | 3 months | Lay out panels, steer light with mirrors |
| 8 | The Red Giant | 6 months | Share pressure between shells, breathe with the star |
| 9 | The Supernova | 9 months | Shape gas into new stars |
| 10 | The Black Hole | 9½ months | Give up every constellation, in a chosen order |

Then the player falls in and wakes in the dark, with echoes to spend on dark stars. Each one adds a way to play and constellations of its own.

## How the numbers work

Energy per second is the phase's base price × the energy stat × the output of the phase's engine. Playing pays in seconds of progress, so an hour of good play is worth about a day away in every phase.

Prices are generated. `npm run balance` has a reference player live through five lives on the schedule in [`scripts/balance.ts`](scripts/balance.ts), and prices each star at what the player holds when it is due. Run it after changing stars or engines, then check it with `npm run pacing`, which plays the game as four kinds of people. `npm run pacing -- opening` does the same for the time at the paddle.

Each constellation is one way to play its phase, and a gate needs only some of them. Its stars and its bonus strengthen particular parts, layouts or timing, so what a star is worth depends on what the player has built. Plain energy is rare and small. `npm run choices -- 5` buys every star within reach at several moments of a phase and shows what each does to the output. New parts and slots are priced higher, and help for comets and playing lower.

From The Loop on, time away is saved in full and never runs out. Spending it runs the game forward until a new star is within reach, or the one selected in the sky, so stars lit along the way count for the rest of it.

Feats, in [`src/data/feats.ts`](src/data/feats.ts), are goals for playing by hand. Each adds 10% to all energy in its own phase only. Some stars offer a choice of two bonuses, called star powers in the game, which stay useful in later phases.

## Code

| Path | Contents |
| --- | --- |
| `src/core` | Rules, time, saves; free of the DOM |
| `src/data` | Stars and their effects, story, Firsts, generated sky and prices |
| `src/phases` | One folder per phase: engine, scene and panel |
| `src/scenes`, `src/gfx` | Scene host and the WebGL 2 renderer |
| `src/ui` | Interface, star map and story |
| `src/audio` | Synthesised sound, and the composer that writes each phase's music as it plays |
| `src/site`, `index.html` | The front page |

`npm test` runs the tests, `npm run engine -- 5` prints how one phase's engine grows, `npm run sky` rebuilds the map from `scripts/figures.json`, and `npm run media` records the front page's videos.

## Saves

One save in the browser's local storage. Settings has a code to back it up or move it to another device.

Constellation figures are from [d3-celestial](https://github.com/ofrohn/d3-celestial), under the [BSD 3-Clause licence](public/licences.txt).
