// world.js — game state and rules. The one core mechanic: THREAD.
// Stepping into a new corridor lays gold thread and spends it; backtracking
// along your own line unravels it and pays it back. Dead ends tangle it,
// ember floors burn it double, wardens cut it. Everything else (keys,
// sluices, flares, chalk) exists to change which route your thread takes.

import { VAULTS, ACTS, TUNING } from './config.js';
import { generateMaze, bfsDistances, findPath, farthestCells, openDegree, cellKey, edgeKey, DIRS, isOpen } from './maze.js';
import { shuffle } from './random.js';

export function createWorld() {
  return {
    vaultIndex: 0,
    unlocked: 1,
    completed: new Set(),
    totalScore: 0,
    vault: null,
    state: 'playing', // playing | complete | campaign-complete
    banner: null,
    log: [],
    particles: [],
    shake: 0,
    soundQueue: [],
  };
}

function say(world, text, kind = 'info') {
  world.log.unshift({ text, kind });
  world.log = world.log.slice(0, 4);
}
function banner(world, title, detail, kind = 'gold') {
  world.banner = { title, detail, kind, until: world.vault.time + 2.6 };
}
function burst(world, x, y, colour, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (x * 7 + y * 13) % 1;
    world.particles.push({ x, y, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6 - 0.6, life: 0.7, colour });
  }
}

export function startVault(world, index) {
  const def = VAULTS[index];
  const maze = generateMaze(def.cols, def.rows, def.seed, def.braid);
  const start = { x: 0, y: def.rows - 1 };
  const exit = { x: def.cols - 1, y: 0 };
  const distFromStart = bfsDistances(maze, start.x, start.y);
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y) || [];
  const solutionSet = new Set(solution.map((c) => cellKey(c.x, c.y)));

  // Keys hide at far dead ends first — worth the detour, never on the
  // solution's doorstep. Lanterns (checkpoints) sit mid-distance.
  const deadEnds = [];
  for (let y = 0; y < def.rows; y++) for (let x = 0; x < def.cols; x++) {
    if (openDegree(maze.walls, def.cols, x, y) === 1 && !(x === start.x && y === start.y) && !(x === exit.x && y === exit.y)) {
      deadEnds.push({ x, y, d: distFromStart[y * def.cols + x] });
    }
  }
  deadEnds.sort((a, b) => b.d - a.d);
  const keys = [];
  for (const c of deadEnds) {
    if (keys.length >= def.keys) break;
    if (keys.some((k) => Math.abs(k.x - c.x) + Math.abs(k.y - c.y) < 5)) continue;
    keys.push({ x: c.x, y: c.y, taken: false });
  }
  if (keys.length < def.keys) {
    for (const c of farthestCells(maze, distFromStart, def.keys + 4, 5)) {
      if (keys.length >= def.keys) break;
      if ((c.x === exit.x && c.y === exit.y) || keys.some((k) => k.x === c.x && k.y === c.y)) continue;
      keys.push({ x: c.x, y: c.y, taken: false });
    }
  }
  const keySet = new Set(keys.map((k) => cellKey(k.x, k.y)));

  const rng = maze.rng;
  const allCells = [];
  for (let y = 0; y < def.rows; y++) for (let x = 0; x < def.cols; x++) {
    const k = cellKey(x, y);
    if (k === cellKey(start.x, start.y) || k === cellKey(exit.x, exit.y) || keySet.has(k)) continue;
    allCells.push({ x, y, d: distFromStart[y * def.cols + x] });
  }
  const shuffled = shuffle(allCells, rng);
  const lanterns = shuffled.filter((c) => c.d > solution.length * 0.35 && c.d < solution.length * 0.9).slice(0, 2)
    .map((c) => ({ x: c.x, y: c.y, lit: false }));
  const used = new Set([...keySet, ...lanterns.map((c) => cellKey(c.x, c.y))]);
  const spools = shuffled.filter((c) => !used.has(cellKey(c.x, c.y)) && c.d > 8).slice(0, 2)
    .map((c) => { used.add(cellKey(c.x, c.y)); return { x: c.x, y: c.y, taken: false }; });
  const flarePickups = shuffled.filter((c) => !used.has(cellKey(c.x, c.y)) && c.d > 6).slice(0, 2)
    .map((c) => { used.add(cellKey(c.x, c.y)); return { x: c.x, y: c.y, taken: false }; });
  const embers = new Set(shuffled.filter((c) => !used.has(cellKey(c.x, c.y)) && !solutionSet.has(cellKey(c.x, c.y)))
    .slice(0, def.embers).map((c) => cellKey(c.x, c.y)));

  // Sluice gates sit on open edges; they slam shut on a shared timer.
  const openEdges = [];
  for (let y = 0; y < def.rows; y++) for (let x = 0; x < def.cols; x++) {
    for (const d of [DIRS[1], DIRS[2]]) {
      if (!isOpen(maze, x, y, d)) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (solutionSet.has(cellKey(x, y)) && solutionSet.has(cellKey(nx, ny))) continue;
      openEdges.push({ ax: x, ay: y, bx: nx, by: ny, key: edgeKey(x, y, nx, ny), phase: rng() * TUNING.sluicePeriodSeconds });
    }
  }
  const sluices = shuffle(openEdges, rng).slice(0, def.sluices);

  // Wardens patrol between two far cells, through real corridors.
  const wardens = [];
  for (let i = 0; i < def.wardens; i++) {
    const anchors = farthestCells(maze, distFromStart, 6, 7).filter((c) => c.d > solution.length * 0.45);
    const a = anchors[i % Math.max(1, anchors.length)] || exit;
    const distFromA = bfsDistances(maze, a.x, a.y);
    const b = farthestCells(maze, distFromA, 4, 6).find((c) => !(c.x === start.x && c.y === start.y)) || start;
    const route = findPath(maze, a.x, a.y, b.x, b.y) || [a];
    wardens.push({ route, seg: 0, t: 0, dir: 1, x: a.x, y: a.y, stunUntil: 0, phase: i * 1.7 });
  }

  // Par is the true optimal key route (all 6 key orders) with headroom for
  // exploration; thread capacity is tighter than that route, so laying
  // thread down every wrong corridor without unravelling it runs dry,
  // while the spools and backtrack refunds keep a careful keeper solvent.
  let optimalRoute = Infinity;
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const order of orders) {
    let total = 0, cur = start, ok = true;
    for (const ki of order) {
      const leg = findPath(maze, cur.x, cur.y, keys[ki].x, keys[ki].y);
      if (!leg) { ok = false; break; }
      total += leg.length - 1; cur = keys[ki];
    }
    if (!ok) continue;
    const last = findPath(maze, cur.x, cur.y, exit.x, exit.y);
    if (last) optimalRoute = Math.min(optimalRoute, total + last.length - 1);
  }
  if (!Number.isFinite(optimalRoute)) optimalRoute = solution.length * 2;
  const parSteps = Math.round(optimalRoute * 1.35);
  const threadCap = Math.round(optimalRoute * 0.72) + 45;

  world.vaultIndex = index;
  world.state = 'playing';
  world.banner = null;
  world.log = [];
  world.particles = [];
  world.vault = {
    def, act: ACTS[def.act], maze, start, exit, keys, lanterns, spools, flarePickups,
    embers, sluices, wardens, solutionLength: solution.length,
    parSteps, optimalRoute, parTime: Math.round(parSteps / TUNING.walkCellsPerSecond * 1.5),
    player: { x: start.x, y: start.y, px: start.x, py: start.y, tx: start.x, ty: start.y, moving: false, facing: 'E', invulnUntil: 0 },
    checkpoint: { ...start },
    thread: threadCap, threadCap,
    threadCells: new Set([cellKey(start.x, start.y)]),
    threadPath: [{ ...start }],
    explored: new Set([cellKey(start.x, start.y)]),
    chalked: new Set(),
    keysHeld: 0, steps: 0, time: 0, score: 0, chain: 0,
    flares: 2, chalks: 6, unravelStreak: 0, tangles: 0, catches: 0,
    flareUntil: 0, finished: null, autoPath: [],
  };
  say(world, `${def.name} — NEXT key is ringed gold.`);
  return world.vault;
}

export function closedSluiceEdges(vault) {
  const closed = new Set();
  for (const s of vault.sluices) {
    const cycle = (vault.time + s.phase) % TUNING.sluicePeriodSeconds;
    if (cycle > TUNING.sluicePeriodSeconds - TUNING.sluiceClosedSeconds) closed.add(s.key);
  }
  return closed;
}
export function sluiceState(vault, s) {
  const cycle = (vault.time + s.phase) % TUNING.sluicePeriodSeconds;
  const closedAt = TUNING.sluicePeriodSeconds - TUNING.sluiceClosedSeconds;
  return cycle > closedAt
    ? { closed: true, left: TUNING.sluicePeriodSeconds - cycle }
    : { closed: false, left: closedAt - cycle };
}

export function exploredPercent(vault) {
  return Math.round((vault.explored.size / (vault.def.cols * vault.def.rows)) * 100);
}

// One cell step. Returns true when the step happened.
// The one thing to do next, always: nearest untaken key by true corridor
// distance, else the way out. Numbered so the objective, the key badge and
// the chevron all name the same target.
export function nextObjective(vault) {
  const p = vault.player;
  const rest = vault.keys.filter((k) => !k.taken);
  if (!rest.length) {
    const path = findPath(vault.maze, p.x, p.y, vault.exit.x, vault.exit.y) || [];
    return { kind: 'exit', target: vault.exit, steps: Math.max(0, path.length - 1), next: path[1] || null, label: 'WAY OUT' };
  }
  let best = null;
  for (const k of rest) {
    const path = findPath(vault.maze, p.x, p.y, k.x, k.y) || [];
    const steps = Math.max(0, path.length - 1);
    if (!best || steps < best.steps) best = { kind: 'key', target: k, steps, next: path[1] || null };
  }
  best.number = vault.keysHeld + 1;
  best.label = `KEY ${best.number}/${vault.def.keys}`;
  return best;
}

export function stepPlayer(world, dirName) {
  const v = world.vault;
  if (!v || world.state !== 'playing' || v.player.moving) return false;
  const dir = DIRS.find((d) => d.name === dirName);
  const p = v.player;
  p.facing = dirName;
  const nx = p.x + dir.dx, ny = p.y + dir.dy;
  if (!isOpen(v.maze, p.x, p.y, dir, closedSluiceEdges(v))) {
    world.soundQueue.push('bump');
    return false;
  }
  const targetKey = cellKey(nx, ny);
  const backtracking = v.threadPath.length > 1 &&
    v.threadPath[v.threadPath.length - 2].x === nx && v.threadPath[v.threadPath.length - 2].y === ny;
  const isNewThread = !v.threadCells.has(targetKey);
  const emberCost = v.embers.has(targetKey) && isNewThread ? 2 : 0;
  if (!backtracking && isNewThread && v.thread < 1 + emberCost) {
    banner(world, 'OUT OF THREAD', 'Backtrack your gold line — unravelling pays thread back.', 'danger');
    world.soundQueue.push('deny');
    v.autoPath = [];
    return false;
  }
  p.tx = nx; p.ty = ny; p.moving = true;
  v.steps += 1;
  if (backtracking) {
    v.threadPath.pop();
    v.threadCells.delete(cellKey(p.x, p.y));
    v.thread = Math.min(v.threadCap, v.thread + 1);
    v.unravelStreak += 1;
    v.score += 2;
    if (v.unravelStreak === 6) {
      banner(world, `UNRAVELLED 6 CELLS`, `+6 THREAD paid back · thread ${v.thread}/${v.threadCap}`);
      say(world, 'Unravelling pays +1 thread/cell.');
    }
  } else {
    if (v.unravelStreak >= 3) say(world, `Unravelled ${v.unravelStreak} cells: thread back.`);
    v.unravelStreak = 0;
    if (isNewThread) {
      v.thread -= 1 + emberCost;
      v.threadCells.add(targetKey);
      if (emberCost) { banner(world, 'EMBER FLOOR', '−2 extra thread burned on the coals.', 'danger'); world.soundQueue.push('ember'); }
    }
    v.threadPath.push({ x: nx, y: ny });
  }
  return true;
}

// Settle a step instantly (screenshot staging + play-test autopilot):
// runs the same arrival rules as the glide finishing in updateWorld.
export function settleStep(world) {
  if (world.vault && world.vault.player.moving) arrive(world);
}

function arrive(world) {
  const v = world.vault, p = v.player;
  p.x = p.tx; p.y = p.ty; p.px = p.x; p.py = p.y; p.moving = false;
  const here = cellKey(p.x, p.y);
  const firstVisit = !v.explored.has(here);
  v.explored.add(here);
  for (const d of DIRS) {
    const nx = p.x + d.dx, ny = p.y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < v.def.cols && ny < v.def.rows && isOpen(v.maze, p.x, p.y, d)) {
      v.explored.add(cellKey(nx, ny));
    }
  }
  // Dead end: the thread tangles. Cost is named, counted and shown.
  const isDeadEnd = openDegree(v.maze.walls, v.def.cols, p.x, p.y) === 1 &&
    !(p.x === v.start.x && p.y === v.start.y) && !(p.x === v.exit.x && p.y === v.exit.y);
  const keyHere = v.keys.find((k) => !k.taken && k.x === p.x && k.y === p.y);
  if (isDeadEnd && firstVisit && !keyHere) {
    v.tangles += 1;
    v.thread = Math.max(0, v.thread - TUNING.deadEndTangleThread);
    v.time += TUNING.deadEndTangleSeconds;
    banner(world, `DEAD END — THREAD TANGLED`, `−${TUNING.deadEndTangleThread} thread · +${TUNING.deadEndTangleSeconds}s · chalk it (C) next time`, 'danger');
    say(world, `Tangle #${v.tangles}: −${TUNING.deadEndTangleThread} thread, +${TUNING.deadEndTangleSeconds}s.`, 'danger');
    world.soundQueue.push('tangle');
    world.shake = 0.35;
  }
  if (keyHere) {
    keyHere.taken = true;
    v.keysHeld += 1;
    v.chain += 1;
    const gain = 100 * v.chain;
    v.score += gain;
    banner(world, `KEY ${v.keysHeld}/${v.def.keys} FOUND`, `+${gain} = 100 × CHAIN ${v.chain} · ${v.keysHeld >= v.def.keys ? 'THE WAY OUT IS OPEN' : `${v.def.keys - v.keysHeld} keys still hidden`}`);
    say(world, `Key ${v.keysHeld}/${v.def.keys}: +${gain} = 100 × CHAIN ${v.chain}.`);
    burst(world, p.x, p.y, '#ffd166', 18);
    world.soundQueue.push('key');
  }
  const spool = v.spools.find((s) => !s.taken && s.x === p.x && s.y === p.y);
  if (spool) {
    spool.taken = true;
    v.thread = Math.min(v.threadCap, v.thread + 30);
    v.score += 150;
    banner(world, 'THREAD SPOOL', `+30 thread · +150 = 30 × 5 · thread ${v.thread}/${v.threadCap}`);
    world.soundQueue.push('spool');
  }
  const flarePickup = v.flarePickups.find((s) => !s.taken && s.x === p.x && s.y === p.y);
  if (flarePickup) {
    flarePickup.taken = true;
    v.flares += 1;
    banner(world, 'FLARE FOUND', `Flares ${v.flares} — press F to map a radius and stun wardens.`);
    world.soundQueue.push('spool');
  }
  const lantern = v.lanterns.find((l) => !l.lit && l.x === p.x && l.y === p.y);
  if (lantern) {
    lantern.lit = true;
    v.checkpoint = { x: p.x, y: p.y };
    banner(world, 'LANTERN LIT', 'Checkpoint set — a warden sends you back here, not to the start.');
    burst(world, p.x, p.y, '#9bf6c8', 12);
    world.soundQueue.push('lantern');
  }
  if (p.x === v.exit.x && p.y === v.exit.y) {
    if (v.keysHeld >= v.def.keys) finishVault(world);
    else {
      banner(world, 'THE WAY OUT IS LOCKED', `${v.keysHeld}/${v.def.keys} keys — the gate shows what it still needs.`, 'danger');
      world.soundQueue.push('deny');
    }
  }
}

function finishVault(world) {
  const v = world.vault;
  const threadFactor = 1 + v.thread / v.threadCap;
  const timeFactor = Math.max(0.5, Math.min(2, v.parTime / Math.max(1, v.time)));
  const exitGain = Math.round(800 * v.keysHeld * threadFactor * timeFactor);
  const mapGain = exploredPercent(v) * 4;
  v.score += exitGain + mapGain;
  const grade = v.time <= v.parTime && v.steps <= v.parSteps ? 'S'
    : v.time <= v.parTime * 1.4 ? 'A' : v.time <= v.parTime * 2 ? 'B' : 'C';
  v.finished = { exitGain, mapGain, threadFactor, timeFactor, grade };
  world.state = world.vaultIndex >= VAULTS.length - 1 ? 'campaign-complete' : 'complete';
  world.completed.add(world.vaultIndex);
  world.unlocked = Math.max(world.unlocked, Math.min(VAULTS.length, world.vaultIndex + 2));
  world.totalScore += v.score;
  burst(world, v.exit.x, v.exit.y, '#ffd166', 42);
  world.soundQueue.push('finish');
  say(world, `${v.def.name} cleared — grade ${grade}, ${v.score.toLocaleString('en-US')} points.`);
}

export function useFlare(world) {
  const v = world.vault;
  if (!v || world.state !== 'playing' || v.flares <= 0) return false;
  v.flares -= 1;
  v.flareUntil = v.time + 1.2;
  let mapped = 0;
  for (let y = 0; y < v.def.rows; y++) for (let x = 0; x < v.def.cols; x++) {
    if (Math.abs(x - v.player.x) + Math.abs(y - v.player.y) <= TUNING.flareRadius) {
      const k = cellKey(x, y);
      if (!v.explored.has(k)) { v.explored.add(k); mapped += 1; }
    }
  }
  for (const w of v.wardens) w.stunUntil = v.time + TUNING.flareStunSeconds;
  const gain = mapped * 2;
  v.score += gain;
  banner(world, 'FLARE — MAP FILLS IN', `+${gain} = ${mapped} new cells × 2 · wardens stunned ${TUNING.flareStunSeconds}s · map ${exploredPercent(v)}%`);
  say(world, `Flare mapped ${mapped} cells: +${gain}. Map ${exploredPercent(v)}%.`);
  burst(world, v.player.x, v.player.y, '#aef3ff', 26);
  world.soundQueue.push('flare');
  return true;
}

export function useChalk(world) {
  const v = world.vault;
  if (!v || world.state !== 'playing' || v.chalks <= 0) return false;
  const here = cellKey(v.player.x, v.player.y);
  if (v.chalked.has(here)) return false;
  v.chalked.add(here);
  v.chalks -= 1;
  const deadEnd = openDegree(v.maze.walls, v.def.cols, v.player.x, v.player.y) === 1;
  if (deadEnd) {
    v.score += TUNING.chalkDeadEndScore;
    banner(world, 'DEAD END CHALKED', `+${TUNING.chalkDeadEndScore} — the next keeper thanks you. Chalk ${v.chalks} left.`);
  } else {
    banner(world, 'CHALK MARK', `Junction marked. Chalk ${v.chalks} left.`);
  }
  world.soundQueue.push('chalk');
  return true;
}

export function clickCell(world, cx, cy) {
  const v = world.vault;
  if (!v || world.state !== 'playing') return false;
  if (cx < 0 || cy < 0 || cx >= v.def.cols || cy >= v.def.rows) return false;
  const path = findPath(v.maze, v.player.x, v.player.y, cx, cy, closedSluiceEdges(v));
  if (!path || path.length < 2) return false;
  v.autoPath = path.slice(1);
  say(world, `Route plotted: ${v.autoPath.length} steps to the marked cell.`);
  return true;
}

function wardenCatch(world, w) {
  const v = world.vault;
  v.catches += 1;
  v.time += TUNING.wardenCatchSeconds;
  v.thread = Math.max(0, v.thread - TUNING.wardenCatchThread);
  v.chain = 0;
  v.player.x = v.checkpoint.x; v.player.y = v.checkpoint.y;
  v.player.px = v.player.x; v.player.py = v.player.y;
  v.player.tx = v.player.x; v.player.ty = v.player.y; v.player.moving = false;
  v.player.invulnUntil = v.time + 2.5;
  v.autoPath = [];
  v.threadPath = [{ x: v.player.x, y: v.player.y }];
  v.threadCells = new Set([cellKey(v.player.x, v.player.y)]);
  banner(world, 'WARDEN CUT YOUR THREAD', `+${TUNING.wardenCatchSeconds}s · −${TUNING.wardenCatchThread} thread · back to the lit lantern`, 'danger');
  say(world, `Caught: +${TUNING.wardenCatchSeconds}s, −${TUNING.wardenCatchThread} thread.`, 'danger');
  world.shake = 0.5;
  world.soundQueue.push('catch');
  burst(world, v.player.x, v.player.y, '#ff6f91', 20);
}

export function updateWorld(world, dt, input) {
  const v = world.vault;
  if (!v) return;
  for (const p of world.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  world.particles = world.particles.filter((p) => p.life > 0);
  world.shake = Math.max(0, world.shake - dt);
  if (world.state !== 'playing') return;
  v.time += dt;

  // Wardens patrol their route, stunned by flares.
  for (const w of v.wardens) {
    if (v.time < w.stunUntil || w.route.length < 2) continue;
    w.t += dt * TUNING.wardenCellsPerSecond;
    while (w.t >= 1) {
      w.t -= 1;
      w.seg += w.dir;
      if (w.seg >= w.route.length - 1) { w.seg = w.route.length - 1; w.dir = -1; }
      if (w.seg <= 0) { w.seg = 0; w.dir = 1; }
    }
    const a = w.route[w.seg];
    const b = w.route[Math.max(0, Math.min(w.route.length - 1, w.seg + w.dir))] || a;
    w.x = a.x + (b.x - a.x) * w.t;
    w.y = a.y + (b.y - a.y) * w.t;
    const dx = w.x - v.player.px, dy = w.y - v.player.py;
    if (dx * dx + dy * dy < 0.22 && v.time > v.player.invulnUntil) wardenCatch(world, w);
  }

  // Player: smooth cell-to-cell glide; held direction or plotted route.
  const p = v.player;
  if (!p.moving) {
    let stepped = false;
    if (input.dir) stepped = stepPlayer(world, input.dir);
    if (!stepped && v.autoPath.length) {
      const next = v.autoPath[0];
      const dir = DIRS.find((d) => p.x + d.dx === next.x && p.y + d.dy === next.y);
      if (dir && stepPlayer(world, dir.name)) v.autoPath.shift();
      else if (!dir) v.autoPath = [];
      // A closed sluice simply waits: the route resumes when it opens.
    }
  }
  if (p.moving) {
    const speed = TUNING.walkCellsPerSecond * (input.dash ? TUNING.dashMultiplier : 1);
    const dx = p.tx - p.px, dy = p.ty - p.py;
    const dist = Math.hypot(dx, dy);
    const move = speed * dt;
    if (move >= dist) arrive(world);
    else { p.px += (dx / dist) * move; p.py += (dy / dist) * move; }
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
