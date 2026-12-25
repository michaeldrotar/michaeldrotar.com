# Riftwright

A browser game about building mechs and sending them through alien rifts. Weld a mech together in the workshop, pilot it through an operation in MOBA-style combat, then repair, scrap or replace what comes back. Mechs can be lost. Builder skills and blueprints stay.

## Run

```sh
npm install
npm run dev    # http://localhost:5290/riftwright/
```

`npm run build` writes the game to `../public/riftwright`, which the website serves at [/riftwright](https://www.michaeldrotar.com/riftwright). `npm start` previews that build at the local address above.

## Controls

| Input | Action |
| --- | --- |
| Right click | Move, attack, mine |
| A, then click | Attack-move |
| S / H | Stop / hold position |
| Q W E R D F Space | Abilities, aimed at the cursor |
| Shift | Queue orders |
| Y, mouse wheel | Camera lock, zoom |
| Tab / Esc | Build details / pause |

WASD movement and key rebinding are in Settings.

## Saves

Three slots in the browser's local storage. Export and import codes are on the title screen.

## Code

| Path | Contents |
| --- | --- |
| `src/data` | Parts, chassis, aliens, regions, skills, events, story |
| `src/game` | Workshop economy, operations, progression, saves |
| `src/sim` | Battle simulation, free of DOM and rendering |
| `src/render` | Three.js scenes, models and effects |
| `src/ui` | Menus and battle HUD |

`npm test` runs the tests. `npm run balance` has a bot fight every mission type with a range of rigs, and `npm run campaign -- 0 45` plays a whole career with starter 0 for 45 seconds.

Icons are from [game-icons.net](https://game-icons.net), CC BY 3.0.
