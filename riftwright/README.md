# Riftwright

A browser game about building mechs and holding the line against alien rifts. Put a mech together in the bay, pick a front and stay on it for twenty minutes: weapons fire on their own, you do the moving, and upgrades arrive while you fight. A mech that goes down loses parts. Designs, training and mastery stay.

## Run

```sh
npm install
npm run dev    # http://localhost:5290/riftwright/
```

`npm run build` writes the game to `../public/riftwright`, which the website serves at [/riftwright](https://www.michaeldrotar.com/riftwright). `npm start` previews that build at the local address above.

## Controls

| | Gamepad | Keyboard and mouse | Touch |
| --- | --- | --- | --- |
| Move | Left stick | WASD, arrows, or hold left click | Drag anywhere |
| Abilities | A X Y B | Space Q E R | Buttons |
| Take an upgrade | D-pad left, up, right | 1 2 3 | Tap the card |
| Reroll, banish | D-pad down, LB | 4, 5 | Buttons |
| Map, pause | View, Menu | Tab, Esc | Buttons |
| Zoom | Right stick | Mouse wheel | Pause menu |

Menus work with a stick or D-pad, arrow keys, mouse or touch.

## A run

- Quests start at 2, 5, 10 and 15 minutes. The boss arrives at 20.
- The run ends when the boss dies, the mech goes down or the base falls.
- A part's 4th, 8th and 12th bonus in a run each unlock something special. Quest rewards count as three.
- Two parts with three bonuses each can combine into a synergy.
- Every weapon mount left empty makes the others 20% stronger.

## Saves

Three slots in the browser's local storage. Export and import codes are on the title screen.

## Code

| Path | Contents |
| --- | --- |
| `src/data` | Parts, families, aliens, fronts, upgrades, projects, story |
| `src/game` | Workshop, saves, what a run earns or costs |
| `src/sim` | The run itself, free of DOM and rendering |
| `src/render` | Three.js scenes, models and effects |
| `src/ui` | Menus and battle HUD |

`npm test` runs the tests. `npm run balance -- gunner farm 1 2` has a bot play two whole runs with the Gunner on the farm at threat 1. After using a new icon name, run `npm run icons`.

Icons are from [game-icons.net](https://game-icons.net), CC BY 3.0.
