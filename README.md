# THREADLIGHT — 12 vaults, 36 keys, 9 wardens, 1 way out

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kara93-code/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kara93-code/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entered in [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) on make.fun.

Every wrong turn burns thread. Backtrack your gold line and it pays you back.

A complete maze game for desktop browser, played with keyboard and mouse,
from static files with no network request.

## The one mechanic: thread

- Stepping into a **new corridor** lays gold thread and spends **−1 thread**.
- **Backtracking** along your own line unravels it and pays **+1 thread** per cell.
- A **dead end** tangles the thread: −6 thread, +4 seconds. Chalk it (C) for +120.
- **Ember floors** burn double. **Wardens** cut your thread and send you to the lit lantern.
- Run out of thread and the only way on is back along your own line.

## The campaign

3 acts — the Saltworks, the Flooded Archive, the Ember Cistern — 12 named
vaults, 3 keys per vault (36 total), 9 wardens, sluice gates that slam on a
timer, flares that fill the map and stun wardens, thread spools, checkpoints.
Every run is timed and counted against par; the map fills as you go; every
score shows its factors (`+300 = 100 × CHAIN 3`,
`EXIT = 800 × KEYS × THREAD × TIME`).

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

WASD / arrows move · click a corridor to plot a route · F flare · C chalk ·
Shift dash · R restart · [ ] change vault · M mute.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output and writes `dossier.json` via the kit's
`vendor/makefun-game.ts`, unchanged.

Source is split one job per file under `game/src/`: `config.js` (campaign),
`maze.js` (generation + pathfinding), `world.js` (rules), `render.js`
(maze + actors), `hud.js` (run panel + map), `input.js`, `audio.js`,
`shots.js` (deterministic screenshot states), `main.js` (loop).

MIT licensed. Original idea, art, sounds and names.
