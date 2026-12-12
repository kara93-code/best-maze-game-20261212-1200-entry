// maze.js — seeded maze generation, braiding (loops), BFS distances and
// pathfinding. Pure logic: no canvas, no DOM, testable in Node.

import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'E', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'S', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'W', dx: -1, dy: 0, bit: 8, opposite: 2 },
];

export const cellKey = (x, y) => `${x},${y}`;
export const edgeKey = (ax, ay, bx, by) =>
  ax < bx || (ax === bx && ay < by) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;

export function generateMaze(cols, rows, seed, braid = 0.15) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  seen[(rows - 1) * cols] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = cur.x + d.dx, ny = cur.y + d.dy;
    walls[cur.y * cols + cur.x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opposite;
    seen[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  // Braid: knock extra walls out of dead ends so the maze has loops —
  // a wrong turn can circle back instead of always forcing a full retreat,
  // and sluice gates can sit on loop edges without sealing the vault.
  const deadEnds = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (openDegree(walls, cols, x, y) === 1) deadEnds.push({ x, y });
  }
  for (const cell of shuffle(deadEnds, rng)) {
    if (rng() > braid) continue;
    const closed = DIRS.filter((d) => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && (walls[cell.y * cols + cell.x] & d.bit);
    });
    if (!closed.length) continue;
    const d = closed[Math.floor(rng() * closed.length)];
    walls[cell.y * cols + cell.x] &= ~d.bit;
    walls[(cell.y + d.dy) * cols + cell.x + d.dx] &= ~d.opposite;
  }
  return { cols, rows, walls, rng };
}

export function openDegree(walls, cols, x, y) {
  const w = walls[y * cols + x];
  return DIRS.reduce((n, d) => n + ((w & d.bit) ? 0 : 1), 0);
}

export function isOpen(maze, x, y, dir, blockedEdges = null) {
  if (maze.walls[y * maze.cols + x] & dir.bit) return false;
  if (blockedEdges && blockedEdges.has(edgeKey(x, y, x + dir.dx, y + dir.dy))) return false;
  return true;
}

export function neighbours(maze, x, y, blockedEdges = null) {
  const out = [];
  for (const d of DIRS) {
    if (!isOpen(maze, x, y, d, blockedEdges)) continue;
    out.push({ x: x + d.dx, y: y + d.dy, dir: d });
  }
  return out;
}

// Breadth-first distances from one cell; -1 where unreachable.
export function bfsDistances(maze, sx, sy, blockedEdges = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of neighbours(maze, cur.x, cur.y, blockedEdges)) {
      const i = n.y * maze.cols + n.x;
      if (dist[i] !== -1) continue;
      dist[i] = dist[cur.y * maze.cols + cur.x] + 1;
      queue.push(n);
    }
  }
  return dist;
}

// Shortest cell path from a to b (inclusive), or null.
export function findPath(maze, ax, ay, bx, by, blockedEdges = null) {
  if (ax === bx && ay === by) return [{ x: ax, y: ay }];
  const prev = new Map([[cellKey(ax, ay), null]]);
  const queue = [{ x: ax, y: ay }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of neighbours(maze, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === bx && n.y === by) {
        const path = [{ x: bx, y: by }];
        let p = cur;
        while (p) { path.push(p); p = prev.get(cellKey(p.x, p.y)); }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

export function farthestCells(maze, dist, count, minGap = 4) {
  const cells = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    cells.push({ x, y, d: dist[y * maze.cols + x] });
  }
  cells.sort((a, b) => b.d - a.d);
  const picked = [];
  for (const c of cells) {
    if (picked.length >= count) break;
    if (picked.some((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < minGap)) continue;
    picked.push(c);
  }
  return picked;
}
