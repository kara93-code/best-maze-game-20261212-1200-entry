// render.js — Premium 2D canvas rendering: beveled stone walls, a glowing
// gold thread, a hooded lantern-keeper, masked wardens and a marked exit.
// The maze fills the left of the frame; hud.js owns the right panel.

import { DIRS, cellKey, findPath } from './maze.js';
import { hashCell } from './random.js';
import { closedSluiceEdges, sluiceState, nextObjective } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

export function computeLayout(vault) {
  const mazeX = 24, mazeY = 92, mazeW = 884, mazeH = 624;
  const cell = Math.min(mazeW / vault.def.cols, mazeH / vault.def.rows);
  const w = cell * vault.def.cols, h = cell * vault.def.rows;
  return {
    mazeX: mazeX + (mazeW - w) / 2, mazeY: mazeY + (mazeH - h) / 2,
    mazeW: w, mazeH: h, cell,
    panelX: 932, panelW: 324,
    cellAt(px, py) {
      const cx = Math.floor((px - this.mazeX) / cell);
      const cy = Math.floor((py - this.mazeY) / cell);
      return { cx, cy };
    },
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawScene(ctx, world, now) {
  const v = world.vault;
  const pal = v.act.palette;
  const L = computeLayout(v);
  ctx.fillStyle = pal.ink;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // faint act-coloured vignette blobs behind everything
  for (let i = 0; i < 5; i++) {
    const gx = 140 + i * 260, gy = i % 2 ? 90 : 700;
    const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, 300);
    grad.addColorStop(0, pal.accent + '14');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - 300, gy - 300, 600, 600);
  }
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 10;
    ctx.translate((hashCell(Math.floor(now * 30), 1) - 0.5) * s, (hashCell(2, Math.floor(now * 30)) - 0.5) * s);
  }
  drawMazeFloor(ctx, v, L, pal);
  drawThread(ctx, v, L);
  drawWalls(ctx, v, L, pal);
  drawSluices(ctx, v, L, pal);
  drawExit(ctx, v, L, pal, now);
  drawPickups(ctx, v, L, pal, now);
  drawChalk(ctx, v, L);
  for (const w of v.wardens) drawWarden(ctx, v, L, w, now);
  drawKeeper(ctx, v, L, now);
  drawParticles(ctx, world, L);
  if (v.time < v.flareUntil) drawFlareRing(ctx, v, L);
  ctx.restore();
  return L;
}

function drawMazeFloor(ctx, v, L, pal) {
  const { cell } = L;
  rr(ctx, L.mazeX - 10, L.mazeY - 10, L.mazeW + 20, L.mazeH + 20, 14);
  ctx.fillStyle = '#00000055';
  ctx.fill();
  for (let y = 0; y < v.def.rows; y++) for (let x = 0; x < v.def.cols; x++) {
    const px = L.mazeX + x * cell, py = L.mazeY + y * cell;
    ctx.fillStyle = (x + y) % 2 ? pal.floorA : pal.floorB;
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    const h = hashCell(x, y, v.def.seed);
    if (h > 0.82) { // worn stone flecks
      ctx.fillStyle = '#ffffff10';
      ctx.beginPath();
      ctx.arc(px + cell * (0.25 + h * 0.4), py + cell * 0.65, cell * 0.07, 0, 7);
      ctx.fill();
    }
    if (v.embers.has(cellKey(x, y))) {
      const glow = ctx.createRadialGradient(px + cell / 2, py + cell / 2, 2, px + cell / 2, py + cell / 2, cell * 0.62);
      glow.addColorStop(0, '#ff8c3b66');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(px, py, cell, cell);
      ctx.fillStyle = '#ffb347';
      for (let i = 0; i < 4; i++) {
        const hx = hashCell(x, y, i * 31 + 7), hy = hashCell(y, x, i * 17 + 3);
        ctx.beginPath();
        ctx.arc(px + cell * (0.2 + hx * 0.6), py + cell * (0.2 + hy * 0.6), Math.max(1.6, cell * 0.055), 0, 7);
        ctx.fill();
      }
    }
    if (!v.explored.has(cellKey(x, y))) {
      ctx.fillStyle = '#00000038';
      ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    }
  }
  // start hearth
  const sx = L.mazeX + v.start.x * cell, sy = L.mazeY + v.start.y * cell;
  ctx.fillStyle = pal.accent + '33';
  rr(ctx, sx + 3, sy + 3, cell - 6, cell - 6, 6); ctx.fill();
  // START label is drawn with the pickups, above the walls.
}

function drawThread(ctx, v, L) {
  if (v.threadPath.length < 2) return;
  const { cell } = L;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [width, colour] of [[cell * 0.30, '#ffd16633'], [cell * 0.15, '#ffd166'], [cell * 0.06, '#fff3c4']]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    v.threadPath.forEach((c, i) => {
      const px = L.mazeX + (c.x + 0.5) * cell, py = L.mazeY + (c.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.lineTo(L.mazeX + (v.player.px + 0.5) * cell, L.mazeY + (v.player.py + 0.5) * cell);
    ctx.stroke();
  }
  // spool anchor at the start of the line
  const a = v.threadPath[0];
  ctx.fillStyle = '#b8860b';
  ctx.beginPath();
  ctx.arc(L.mazeX + (a.x + 0.5) * cell, L.mazeY + (a.y + 0.5) * cell, cell * 0.16, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
}

function drawKeyShape(ctx, cx, cy, s, now) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(now * 3 + cx) * s * 0.08);
  ctx.rotate(-0.6);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.32, 0, s * 0.30, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, 0); ctx.lineTo(s * 0.55, 0);
  ctx.moveTo(s * 0.38, 0); ctx.lineTo(s * 0.38, s * 0.28);
  ctx.moveTo(s * 0.55, 0); ctx.lineTo(s * 0.55, s * 0.34);
  ctx.stroke();
  ctx.restore();
}

function drawPickups(ctx, v, L, pal, now) {
  const { cell } = L;
  const centre = (c) => [L.mazeX + (c.x + 0.5) * cell, L.mazeY + (c.y + 0.5) * cell];
  const objective = nextObjective(v);
  // hunt order: greedy nearest-neighbour chain from the keeper, cached per cell
  const cacheKey = `${v.player.x},${v.player.y},${v.keysHeld}`;
  if (!v._orderCache || v._orderCache.key !== cacheKey) {
    const order = new Map();
    let cur = v.player;
    const rest = v.keys.filter((k) => !k.taken);
    let rank = v.keysHeld + 1;
    while (rest.length) {
      let bi = 0, bd = Infinity;
      rest.forEach((k, i) => {
        const d = (findPath(v.maze, cur.x, cur.y, k.x, k.y) || []).length;
        if (d < bd) { bd = d; bi = i; }
      });
      const [picked] = rest.splice(bi, 1);
      order.set(picked, rank++);
      cur = picked;
    }
    v._orderCache = { key: cacheKey, order };
  }
  v.keys.forEach((k, i) => {
    if (k.taken) return;
    const [cx, cy] = centre(k);
    const isNext = objective.kind === 'key' && objective.target === k;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.75);
    glow.addColorStop(0, '#ffd16655'); glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow; ctx.fillRect(cx - cell, cy - cell, cell * 2, cell * 2);
    if (isNext) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, cell * (0.52 + Math.sin(now * 4) * 0.06), 0, 7); ctx.stroke();
    }
    drawKeyShape(ctx, cx, cy, cell * 0.62, now);
    // numbered badge: which key this is in the hunt
    const bx = cx + cell * 0.34, by = cy - cell * 0.34;
    ctx.beginPath(); ctx.arc(bx, by, Math.max(9, cell * 0.24), 0, 7);
    ctx.fillStyle = isNext ? '#ffd166' : '#39435c'; ctx.fill();
    ctx.strokeStyle = '#10141f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = isNext ? '#161a24' : '#e8e2d0';
    ctx.font = `800 ${Math.max(10, cell * 0.3)}px Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(v._orderCache.order.get(k) || i + 1), bx, by + Math.max(10, cell * 0.3) * 0.36);
  });
  // gold chevron on the next corridor toward the objective
  if (objective.next && v.state !== 'complete') {
    const [nx, ny] = centre(objective.next);
    const dx = objective.next.x - v.player.x, dy = objective.next.y - v.player.y;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#10141f'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cell * 0.26, 0); ctx.lineTo(-cell * 0.14, -cell * 0.2); ctx.lineTo(-cell * 0.14, cell * 0.2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  for (const s of v.spools) {
    if (s.taken) continue;
    const [cx, cy] = centre(s);
    ctx.fillStyle = '#8a5a2b';
    rr(ctx, cx - cell * 0.22, cy - cell * 0.30, cell * 0.44, cell * 0.60, 4); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = cell * 0.09;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(cx - cell * 0.22, cy + i * cell * 0.16); ctx.lineTo(cx + cell * 0.22, cy + i * cell * 0.16); ctx.stroke();
    }
  }
  for (const f of v.flarePickups) {
    if (f.taken) continue;
    const [cx, cy] = centre(f);
    ctx.fillStyle = '#aef3ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - cell * 0.36); ctx.lineTo(cx + cell * 0.16, cy + cell * 0.05);
    ctx.lineTo(cx + cell * 0.30, cy + cell * 0.05); ctx.lineTo(cx + cell * 0.10, cy + cell * 0.36);
    ctx.lineTo(cx - cell * 0.10, cy + cell * 0.36); ctx.lineTo(cx - cell * 0.30, cy + cell * 0.05);
    ctx.lineTo(cx - cell * 0.16, cy + cell * 0.05); ctx.closePath(); ctx.fill();
  }
  for (const l of v.lanterns) {
    const [cx, cy] = centre(l);
    if (l.lit) {
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.1);
      glow.addColorStop(0, '#9bf6c855'); glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow; ctx.fillRect(cx - cell * 1.2, cy - cell * 1.2, cell * 2.4, cell * 2.4);
    }
    ctx.strokeStyle = l.lit ? '#9bf6c8' : pal.dim;
    ctx.lineWidth = Math.max(2, cell * 0.07);
    rr(ctx, cx - cell * 0.20, cy - cell * 0.30, cell * 0.40, cell * 0.60, 5); ctx.stroke();
    ctx.fillStyle = l.lit ? '#d8ffe9' : '#5a6a62';
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.13, 0, 7); ctx.fill();
  }
  // START pill above the walls, clamped inside the maze
  const sx = L.mazeX + v.start.x * cell, sy = L.mazeY + v.start.y * cell;
  const labelX = Math.max(L.mazeX + cell * 0.78, sx + cell * 0.5);
  ctx.font = `700 ${Math.max(9, cell * 0.26)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#10141fd9';
  rr(ctx, labelX - cell * 0.6, sy - cell * 0.5, cell * 1.2, cell * 0.4, 6); ctx.fill();
  ctx.fillStyle = '#e8e2d0';
  ctx.fillText('START', labelX, sy - cell * 0.21);
}

function drawSluices(ctx, v, L, pal) {
  const { cell } = L;
  const closed = closedSluiceEdges(v);
  for (const s of v.sluices) {
    const isClosed = closed.has(s.key);
    const state = sluiceState(v, s);
    const mx = L.mazeX + ((s.ax + s.bx) / 2 + 0.5) * cell;
    const my = L.mazeY + ((s.ay + s.by) / 2 + 0.5) * cell;
    const vertical = s.ax !== s.bx;
    ctx.save();
    ctx.translate(mx, my);
    if (!vertical) ctx.rotate(Math.PI / 2);
    // gate posts
    ctx.fillStyle = pal.wallDark;
    ctx.fillRect(-cell * 0.09, -cell * 0.52, cell * 0.18, cell * 0.20);
    ctx.fillRect(-cell * 0.09, cell * 0.32, cell * 0.18, cell * 0.20);
    if (isClosed) {
      ctx.fillStyle = '#3d4b63';
      ctx.fillRect(-cell * 0.11, -cell * 0.5, cell * 0.22, cell);
      ctx.strokeStyle = '#aef3ff'; ctx.lineWidth = Math.max(1.5, cell * 0.05);
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(-cell * 0.11, i * cell * 0.14); ctx.lineTo(cell * 0.11, i * cell * 0.14); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = state.left < 1.2 ? '#ff6f91' : '#aef3ff88';
      ctx.lineWidth = Math.max(1.5, cell * 0.05);
      ctx.setLineDash([cell * 0.12, cell * 0.10]);
      ctx.beginPath(); ctx.moveTo(0, -cell * 0.5); ctx.lineTo(0, cell * 0.5); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

function drawExit(ctx, v, L, pal, now) {
  const { cell } = L;
  const ex = L.mazeX + v.exit.x * cell, ey = L.mazeY + v.exit.y * cell;
  const open = v.keysHeld >= v.def.keys;
  const cx = ex + cell / 2;
  const pulse = 0.75 + Math.sin(now * 4) * 0.25;
  const glow = ctx.createRadialGradient(cx, ey + cell / 2, 2, cx, ey + cell / 2, cell * (open ? 2.0 : 1.2));
  glow.addColorStop(0, open ? `rgba(87,217,163,${0.5 * pulse})` : 'rgba(255,209,102,0.28)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cell * 2.2, ey - cell * 2.2, cell * 4.4, cell * 4.4);
  // arch doorway
  ctx.fillStyle = open ? '#123c2a' : '#2c2413';
  ctx.beginPath();
  ctx.moveTo(ex + cell * 0.14, ey + cell * 0.96);
  ctx.lineTo(ex + cell * 0.14, ey + cell * 0.42);
  ctx.quadraticCurveTo(cx, ey - cell * 0.08, ex + cell * 0.86, ey + cell * 0.42);
  ctx.lineTo(ex + cell * 0.86, ey + cell * 0.96);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = open ? '#57d9a3' : '#ffd166';
  ctx.lineWidth = Math.max(2.5, cell * 0.09);
  ctx.stroke();
  if (open) {
    ctx.fillStyle = '#d8ffe9';
    ctx.beginPath();
    ctx.moveTo(cx, ey + cell * 0.30); ctx.lineTo(cx + cell * 0.18, ey + cell * 0.62); ctx.lineTo(cx - cell * 0.18, ey + cell * 0.62);
    ctx.closePath(); ctx.fill();
  } else {
    // chains + keyholes still needed
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath();
    ctx.moveTo(ex + cell * 0.16, ey + cell * 0.34); ctx.lineTo(ex + cell * 0.84, ey + cell * 0.78);
    ctx.moveTo(ex + cell * 0.84, ey + cell * 0.34); ctx.lineTo(ex + cell * 0.16, ey + cell * 0.78);
    ctx.stroke();
    for (let i = 0; i < v.def.keys; i++) {
      ctx.fillStyle = i < v.keysHeld ? '#ffd166' : '#555c66';
      ctx.beginPath();
      ctx.arc(cx + (i - (v.def.keys - 1) / 2) * cell * 0.26, ey + cell * 0.56, cell * 0.085, 0, 7);
      ctx.fill();
    }
  }
  ctx.fillStyle = open ? '#57d9a3' : '#ffd166';
  ctx.font = `800 ${Math.max(11, cell * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'WAY OUT — OPEN' : 'WAY OUT', Math.min(cx, L.mazeX + L.mazeW - cell * 1.5), ey < cell ? ey + cell * 1.42 : ey - cell * 0.14);
}

function drawWalls(ctx, v, L, pal) {
  const { cell } = L;
  const thick = Math.max(5, cell * 0.20);
  ctx.lineCap = 'round';
  const segments = [];
  for (let y = 0; y < v.def.rows; y++) for (let x = 0; x < v.def.cols; x++) {
    const w = v.maze.walls[y * v.def.cols + x];
    const px = L.mazeX + x * cell, py = L.mazeY + y * cell;
    if (w & 1) segments.push([px, py, px + cell, py]);
    if (w & 8) segments.push([px, py, px, py + cell]);
    if (y === v.def.rows - 1 && (w & 4)) segments.push([px, py + cell, px + cell, py + cell]);
    if (x === v.def.cols - 1 && (w & 2)) segments.push([px + cell, py, px + cell, py + cell]);
  }
  for (const [width, colour, dy] of [[thick + 3, '#00000066', 3], [thick, pal.wallDark, 0], [thick * 0.62, pal.wall, -thick * 0.14], [thick * 0.26, pal.wallTop, -thick * 0.30]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1 + dy); ctx.lineTo(x2, y2 + dy); }
    ctx.stroke();
  }
  // corner studs
  ctx.fillStyle = pal.wallTop;
  for (let y = 0; y <= v.def.rows; y++) for (let x = 0; x <= v.def.cols; x++) {
    if (hashCell(x, y, 99) > 0.55) continue;
    ctx.beginPath();
    ctx.arc(L.mazeX + x * cell, L.mazeY + y * cell, Math.max(1.6, thick * 0.22), 0, 7);
    ctx.fill();
  }
}

function drawChalk(ctx, v, L) {
  const { cell } = L;
  ctx.strokeStyle = '#ffffffdd';
  ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.lineCap = 'round';
  for (const k of v.chalked) {
    const [x, y] = k.split(',').map(Number);
    const cx = L.mazeX + (x + 0.5) * cell, cy = L.mazeY + (y + 0.5) * cell, s = cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
  }
}

function drawWarden(ctx, v, L, w, now) {
  const { cell } = L;
  const cx = L.mazeX + (w.x + 0.5) * cell;
  const cy = L.mazeY + (w.y + 0.5) * cell + Math.sin(now * 2.4 + w.phase) * cell * 0.05;
  const stunned = v.time < w.stunUntil;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.05);
  glow.addColorStop(0, stunned ? '#aef3ff33' : '#ff534733');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow; ctx.fillRect(cx - cell * 1.1, cy - cell * 1.1, cell * 2.2, cell * 2.2);
  // tall shadow cloak
  ctx.fillStyle = '#15101f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.52);
  ctx.quadraticCurveTo(cx + cell * 0.34, cy - cell * 0.30, cx + cell * 0.30, cy + cell * 0.48);
  ctx.lineTo(cx + cell * 0.12, cy + cell * 0.36);
  ctx.lineTo(cx, cy + cell * 0.50);
  ctx.lineTo(cx - cell * 0.12, cy + cell * 0.36);
  ctx.lineTo(cx - cell * 0.30, cy + cell * 0.48);
  ctx.quadraticCurveTo(cx - cell * 0.34, cy - cell * 0.30, cx, cy - cell * 0.52);
  ctx.fill();
  ctx.strokeStyle = stunned ? '#aef3ff' : '#ff6f91';
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.stroke();
  // porcelain mask
  ctx.fillStyle = '#efe9dc';
  ctx.beginPath(); ctx.ellipse(cx, cy - cell * 0.28, cell * 0.17, cell * 0.22, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#15101f';
  if (stunned) {
    ctx.font = `800 ${cell * 0.34}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText('✦ ✦', cx, cy - cell * 0.62);
    ctx.fillText('× ×', cx, cy - cell * 0.20);
  } else {
    ctx.beginPath();
    ctx.arc(cx - cell * 0.07, cy - cell * 0.30, cell * 0.035, 0, 7);
    ctx.arc(cx + cell * 0.07, cy - cell * 0.30, cell * 0.035, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#15101f'; ctx.lineWidth = Math.max(1.2, cell * 0.035);
    ctx.beginPath(); ctx.arc(cx, cy - cell * 0.16, cell * 0.07, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  ctx.font = `800 ${Math.max(9, cell * 0.26)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#10141f'; ctx.lineWidth = 4;
  ctx.strokeText(stunned ? 'STUNNED' : 'WARDEN', cx, cy + cell * 0.74);
  ctx.fillStyle = stunned ? '#aef3ff' : '#ff6f91';
  ctx.fillText(stunned ? 'STUNNED' : 'WARDEN', cx, cy + cell * 0.74);
}

function drawKeeper(ctx, v, L, now) {
  const { cell } = L;
  const p = v.player;
  const cx = L.mazeX + (p.px + 0.5) * cell;
  const bob = p.moving ? Math.abs(Math.sin(now * 14)) * cell * 0.05 : Math.sin(now * 2.5) * cell * 0.02;
  const cy = L.mazeY + (p.py + 0.5) * cell - bob;
  const blink = v.time < p.invulnUntil && Math.floor(now * 10) % 2 === 0;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.9);
  glow.addColorStop(0, 'rgba(255,209,102,0.42)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow; ctx.fillRect(cx - cell * 2, cy - cell * 2, cell * 4, cell * 4);
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // cloak
  ctx.fillStyle = '#1f6f5b';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.50);
  ctx.quadraticCurveTo(cx + cell * 0.36, cy - cell * 0.28, cx + cell * 0.32, cy + cell * 0.46);
  ctx.quadraticCurveTo(cx, cy + cell * 0.58, cx - cell * 0.32, cy + cell * 0.46);
  ctx.quadraticCurveTo(cx - cell * 0.36, cy - cell * 0.28, cx, cy - cell * 0.50);
  ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(1.5, cell * 0.05); ctx.stroke();
  // hood + face
  ctx.fillStyle = '#2a8a70';
  ctx.beginPath(); ctx.arc(cx, cy - cell * 0.30, cell * 0.24, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(cx, cy - cell * 0.27, cell * 0.155, 0, 7); ctx.fill();
  const look = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[p.facing] || [1, 0];
  ctx.fillStyle = '#22252b';
  ctx.beginPath();
  ctx.arc(cx + look[0] * cell * 0.05 - cell * 0.055, cy - cell * 0.28 + look[1] * cell * 0.04, cell * 0.028, 0, 7);
  ctx.arc(cx + look[0] * cell * 0.05 + cell * 0.055, cy - cell * 0.28 + look[1] * cell * 0.04, cell * 0.028, 0, 7);
  ctx.fill();
  // scarf + belt + spool
  ctx.fillStyle = '#e4572e';
  rr(ctx, cx - cell * 0.20, cy - cell * 0.10, cell * 0.40, cell * 0.13, cell * 0.06); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  rr(ctx, cx - cell * 0.26, cy + cell * 0.20, cell * 0.52, cell * 0.11, 3); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx - cell * 0.30, cy + cell * 0.26, cell * 0.11, 0, 7); ctx.fill();
  // lantern in hand, toward facing
  const lx = cx + look[0] * cell * 0.38 + (look[0] === 0 ? cell * 0.34 : 0);
  const ly = cy + cell * 0.08 + look[1] * cell * 0.16;
  ctx.strokeStyle = '#3a2c14'; ctx.lineWidth = Math.max(2, cell * 0.06);
  rr(ctx, lx - cell * 0.13, ly - cell * 0.18, cell * 0.26, cell * 0.36, 4); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(lx, ly, cell * 0.09 + Math.sin(now * 9) * cell * 0.012, 0, 7); ctx.fill();
  ctx.restore();
  ctx.font = `800 ${Math.max(9, cell * 0.26)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#10141f'; ctx.lineWidth = 4;
  ctx.strokeText('YOU', cx, cy - cell * 0.62);
  ctx.fillStyle = '#fff3c4';
  ctx.fillText('YOU', cx, cy - cell * 0.62);
}

function drawParticles(ctx, world, L) {
  const { cell } = L;
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(L.mazeX + (p.x + 0.5) * cell, L.mazeY + (p.y + 0.5) * cell, Math.max(2, cell * 0.07), 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFlareRing(ctx, v, L) {
  const { cell } = L;
  const cx = L.mazeX + (v.player.px + 0.5) * cell;
  const cy = L.mazeY + (v.player.py + 0.5) * cell;
  const age = 1.2 - (v.flareUntil - v.time);
  ctx.strokeStyle = `rgba(174,243,255,${Math.max(0, 0.9 - age * 0.7)})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * (0.5 + age * 3.6), 0, 7);
  ctx.stroke();
}
