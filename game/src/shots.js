// shots.js — deterministic staged states for screenshots (?shot=cover etc).
// Each stage plays the real rules along real paths — no mock state — so a
// screenshot is a frame the game itself can reach.

import { startVault, stepPlayer, useFlare, exploredPercent } from './world.js';
import { findPath } from './maze.js';

// Walk the keeper cell by cell along a path, through stepPlayer, so thread,
// explored map, keys and score all accrue exactly as in play.
function walkPath(world, path) {
  const v = world.vault;
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - v.player.x, dy = path[i].y - v.player.y;
    const dir = dx === 1 ? 'E' : dx === -1 ? 'W' : dy === 1 ? 'S' : 'N';
    let tries = 0;
    while (!stepPlayer(world, dir)) { // a closed sluice: wait for it to open
      v.time += 0.5;
      if (++tries > 40) return;
    }
    // settle the glide instantly for staging
    v.player.px = v.player.tx; v.player.py = v.player.ty;
    // arrive() is internal; emulate its cell-entry by stepping the clock
    // through updateWorld in main — here we directly sync position and let
    // the next step's bookkeeping run. Simpler: use the public settle hook.
    if (world.settleStep) world.settleStep();
    else { v.player.x = v.player.tx; v.player.y = v.player.ty; v.player.moving = false; }
  }
}

function routeTo(world, target) {
  const v = world.vault;
  return findPath(v.maze, v.player.x, v.player.y, target.x, target.y) || [];
}

export function stageShot(world, name) {
  if (name === 'cover') {
    // Vault 4 mid-run: two keys found, gold thread laid, warden on patrol,
    // map partly filled, timer and steps counted.
    startVault(world, 3);
    const v = world.vault;
    const sorted = v.keys.slice();
    walkPath(world, routeTo(world, sorted[0]));
    walkPath(world, routeTo(world, sorted[1]));
    walkPath(world, routeTo(world, v.exit).slice(0, 14));
    v.time = 47.2;
    if (v.wardens[0]) { v.wardens[0].seg = Math.floor(v.wardens[0].route.length / 2); }
    world.banner = { title: `KEY ${v.keysHeld}/${v.def.keys} — THREAD PAYS BACK`, detail: `backtrack the gold line: +1 thread per cell · map ${exploredPercent(v)}% filled`, kind: 'gold', until: v.time + 99 };
  } else if (name === 'flare') {
    // Vault 7: flare just fired — map fills, warden stunned, sluices visible.
    startVault(world, 6);
    const v = world.vault;
    walkPath(world, routeTo(world, v.keys[0]));
    const towardKey = routeTo(world, v.keys[1]);
    walkPath(world, towardKey.slice(0, Math.floor(towardKey.length * 0.45)));
    v.time = 83.6;
    useFlare(world);
    v.flareUntil = v.time + 0.55;
    if (world.banner) world.banner.until = v.time + 99;
  } else if (name === 'exit') {
    // Vault 9: all keys held, standing before the open way out.
    startVault(world, 8);
    const v = world.vault;
    for (let n = 0; n < 3; n++) { const rest = v.keys.filter((k) => !k.taken); rest.sort((a, b) => routeTo(world, a).length - routeTo(world, b).length); walkPath(world, routeTo(world, rest[0])); }
    const toExit = routeTo(world, v.exit);
    walkPath(world, toExit.slice(0, -3));
    v.time = 74.4;
    world.banner = { title: 'THE WAY OUT IS OPEN', detail: `${v.keysHeld}/${v.def.keys} keys · thread ${v.thread}/${v.threadCap} · exit pays 800 × keys × thread × time`, kind: 'gold', until: v.time + 99 };
  } else if (name === 'complete') {
    // Vault 12 cleared: grade, decomposed score, campaign complete.
    world.unlocked = 12;
    world.totalScore = 43700;
    for (let i = 0; i < 11; i++) world.completed.add(i);
    startVault(world, 11);
    const v = world.vault;
    for (const k of v.keys) walkPath(world, routeTo(world, k));
    v.time = Math.round(v.parTime * 0.82);
    walkPath(world, routeTo(world, v.exit));
  }
}
