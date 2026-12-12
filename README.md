# The Lantern Keeper of Emberwick

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/wasu-tenan/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/wasu-tenan/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entry for the make.fun bounty **Make the best maze game**:
https://make.fun/bounty/best-maze-game-20261212-1200

Wren Halloway, Lantern Keeper of Emberwick, must light **5 districts before
dawn**. Every run is timed to the tenth of a second and every step is counted.

## The game

- **5 seeded districts**, each harder for a reason: Emberwick Gate (21×15,
  8 ember shards, 1 warden, par 1:15.0), The Saffron Cisterns (25×17,
  10 shards, par 1:45.0), The Brasswood (29×19, 12 shards, 2 wardens,
  par 2:20.0), Vesperine Vaults (33×21, 14 shards, par 3:00.0) and Crown of
  Cinders (37×23, 16 shards, 3 wardens, par 3:45.0). The same `?seed=` always
  forges the same five mazes, so two keepers can race identical stone.
- **A way out worth finding:** the Dawn Gate glows with a beacon and a gold
  compass arrow that counts the exact steps home ("Dawn Gate · 142 steps
  NE") — but it stays locked until Wren holds the **Brass Gate-Key** and has
  gathered at least half the district's ember shards.
- **A map that fills as you go:** fog-of-war exploration charts the minimap
  cell by cell, with a live "68% charted" counter, shard/key/warden markers,
  and a pulsing EXIT star.
- **Tools that change the route:** click any corridor to pathfind there,
  named door keys (Copper, Verdigris, Vesper) open locked doors guarding side
  passages, lantern-oil flasks fuel a map-revealing flare (F), chalk marks
  (Space, 20 per district) record tried corridors, and a stamina dash
  (Shift) breaks away from wardens.
- **Wrong turns cost something:** Brother Hollow, Sister Brine, Aunt
  Verdigris and The Ninth Bell hunt by shortest path — a touch costs 1 of
  3 hearts and +5.0s. Thorn snares on the true road cost +3.0s and a limp.
- **Counted everywhere:** timer vs par, steps, score, shards x/12, hearts,
  map %, oil, chalk, dash stamina, an errand checklist, a keeper's log, and
  a district-complete score breakdown (time bonus, shard bonus, map bonus,
  heart bonus).

## Controls

WASD / arrow keys move · click a corridor to pathfind · Shift dash ·
Space drop/wipe chalk · F lantern flare · P pause · R restart district ·
M mute · Enter start / next district. All sound is synthesized WebAudio —
no audio files, no network, no build step.

## Layout

- `game/index.html` + `game/style.css` — the stage
- `game/src/levels.js` — the 5 districts, seeded RNG, names
- `game/src/maze-forge.js` — carves districts, hides keys/shards/doors/wardens, proves the gate reachable
- `game/src/pathfinding.js` — BFS paths for click-to-move, wardens, step counter
- `game/src/render.js` — stone, fog, filling map, HUD, overlays
- `game/src/sound.js` — WebAudio lantern hums and bells
- `game/src/main.js` — input, movement, clock, pickups, staged `?shot=` states
- `main.ts` / `vendor/makefun-game.ts` — the kit hand-in (copies `game/` and
  `screenshots/` to the output and writes `dossier.json`)
- `screenshots/` — 4 real renders (`?shot=play|start|deep|end&seed=4217`)

Run it with any static server, e.g. `node serve.ts`, then open the page.
Verify the hand-in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.
