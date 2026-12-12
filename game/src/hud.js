// hud.js — everything around the maze: title strip, timed-and-counted run
// panel, the map that fills as you go, tools, decomposed score log and the
// 12-vault campaign strip. No empty panel: every box carries a number.

import { VAULTS, TOTALS, GAME_TITLE, GAME_TAGLINE } from './config.js';
import { exploredPercent, formatTime, nextObjective } from './world.js';
import { cellKey } from './maze.js';
import { VIEW_W, VIEW_H } from './render.js';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function panel(ctx, x, y, w, h, pal) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#10141fdd';
  ctx.fill();
  ctx.strokeStyle = pal.accent + '55';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function label(ctx, text, x, y, pal, size = 12) {
  ctx.fillStyle = pal.dim;
  ctx.font = `700 ${size}px Verdana, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, world, L, now) {
  const v = world.vault;
  const pal = v.act.palette;
  drawTitleStrip(ctx, world, pal);
  drawRunPanel(ctx, world, L, pal);
  drawBanner(ctx, world, L, pal);
  drawBottomStrip(ctx, world, pal);
  if (world.state !== 'playing') drawCompleteOverlay(ctx, world, L, pal, now);
}

function drawTitleStrip(ctx, world, pal) {
  const v = world.vault;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText(GAME_TITLE, 24, 44);
  ctx.fillStyle = pal.paper;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`${TOTALS.vaults} vaults · ${TOTALS.keys} keys · ${TOTALS.wardens} wardens · 1 way out`, 296, 42);
  ctx.fillStyle = pal.dim;
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText(GAME_TAGLINE, 24, 68);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.accent;
  ctx.font = '800 16px Verdana, sans-serif';
  ctx.fillText(v.act.name, VIEW_W - 24, 38);
  ctx.fillStyle = pal.paper;
  ctx.font = '700 15px Verdana, sans-serif';
  ctx.fillText(`VAULT ${world.vaultIndex + 1}/${TOTALS.vaults} — ${v.def.name.toUpperCase()}`, VIEW_W - 24, 62);
}

function drawRunPanel(ctx, world, L, pal) {
  const v = world.vault;
  const x = L.panelX, w = L.panelW;
  panel(ctx, x, 84, w, 638, pal);
  const ix = x + 18, iw = w - 36;
  let y = 112;
  label(ctx, 'RUN — TIMED & COUNTED', ix, y, pal); y += 8;
  ctx.fillStyle = pal.paper;
  ctx.font = '800 40px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(formatTime(v.time), ix, y + 38);
  ctx.font = '700 15px Verdana, sans-serif';
  ctx.fillStyle = v.time <= v.parTime ? pal.accent : '#ff9d7a';
  ctx.textAlign = 'right';
  ctx.fillText(`PAR ${formatTime(v.parTime)}`, ix + iw, y + 24);
  ctx.fillStyle = pal.paper;
  ctx.font = '800 24px Verdana, sans-serif';
  ctx.fillText(`${v.steps} STEPS`, ix + iw, y + 46);
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.fillStyle = pal.dim;
  ctx.fillText(`par ${v.parSteps} steps`, ix + iw, y + 64);
  y += 78;

  // Thread meter — the core mechanic, always visible.
  label(ctx, 'GOLD THREAD — new corridor −1 · backtrack +1', ix, y, pal, 11); y += 10;
  rr(ctx, ix, y, iw, 24, 8);
  ctx.fillStyle = '#262c3d'; ctx.fill();
  const frac = Math.max(0, Math.min(1, v.thread / v.threadCap));
  rr(ctx, ix + 2, y + 2, Math.max(0, (iw - 4) * frac), 20, 6);
  ctx.fillStyle = frac < 0.22 ? '#ff5347' : '#ffd166';
  ctx.fill();
  ctx.font = '800 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#161a24'; ctx.lineWidth = 3;
  ctx.strokeText(`THREAD ${v.thread} / ${v.threadCap}`, ix + iw / 2, y + 17);
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(`THREAD ${v.thread} / ${v.threadCap}`, ix + iw / 2, y + 17);
  y += 42;

  // Keys + score
  label(ctx, 'KEYS TO THE WAY OUT', ix, y, pal); 
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 20px Verdana, sans-serif';
  ctx.fillText(`${v.keysHeld} / ${v.def.keys}`, ix + iw, y + 2);
  y += 12;
  for (let i = 0; i < v.def.keys; i++) {
    const kx = ix + 24 + i * 54;
    ctx.strokeStyle = i < v.keysHeld ? '#ffd166' : '#4a5266';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(kx, y + 16, 11, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kx + 10, y + 16); ctx.lineTo(kx + 34, y + 16);
    ctx.moveTo(kx + 26, y + 16); ctx.lineTo(kx + 26, y + 26);
    ctx.moveTo(kx + 34, y + 16); ctx.lineTo(kx + 34, y + 28);
    ctx.stroke();
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.paper;
  ctx.font = '800 26px Verdana, sans-serif';
  ctx.fillText(v.score.toLocaleString('en-US'), ix + iw, y + 24);
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.fillStyle = pal.dim;
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', ix + iw - 104, y + 24);
  ctx.textAlign = 'right';
  y += 54;

  // The map that fills as you go.
  const pct = exploredPercent(v);
  label(ctx, `MAP — FILLS AS YOU GO`, ix, y, pal);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.accent;
  ctx.font = '800 20px Verdana, sans-serif';
  ctx.fillText(`${pct}% MAPPED`, ix + iw, y + 2);
  y += 10;
  drawMinimap(ctx, world, ix, y, iw, 132, pal);
  y += 144;

  // Tools that change the route.
  label(ctx, 'TOOLS — CLICK OR PRESS THE KEY', ix, y, pal); y += 10;
  const tools = [
    { key: 'F', name: 'FLARE', count: v.flares, note: 'r4 · stun', colour: '#aef3ff' },
    { key: 'C', name: 'CHALK', count: v.chalks, note: 'dead end', colour: '#ffffff' },
    { key: '⇧', name: 'DASH', count: '∞', note: 'hold', colour: '#ffb347' },
  ];
  tools.forEach((t, i) => {
    const tx = ix + i * (iw / 3 + 4), tw = iw / 3 - 8;
    rr(ctx, tx, y, tw, 56, 10);
    ctx.fillStyle = '#1a2030'; ctx.fill();
    ctx.strokeStyle = t.colour + '88'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = t.colour;
    ctx.font = '800 15px Verdana, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${t.key} ${t.name}`, tx + 9, y + 20);
    ctx.fillStyle = pal.paper;
    ctx.font = '800 20px Verdana, sans-serif';
    ctx.fillText(`×${t.count}`, tx + 9, y + 44);
    ctx.fillStyle = pal.dim;
    ctx.font = '600 10px Verdana, sans-serif';
    ctx.fillText(t.note, tx + 42, y + 44);
  });
  y += 66;

  // Decomposed score log.
  label(ctx, 'SCORE, FACTOR BY FACTOR', ix, y, pal); y += 8;
  rr(ctx, ix, y, iw, 66, 10);
  ctx.fillStyle = '#141926'; ctx.fill();
  ctx.strokeStyle = '#ffffff1c'; ctx.stroke();
  world.log.slice(0, 3).forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'danger' ? '#ff9d7a' : pal.paper;
    ctx.font = '600 12.5px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(clip(entry.text, 38), ix + 12, y + 22 + i * 20);
  });
  y += 76;

  // Campaign strip: 12 vaults, acts, completion.
  label(ctx, `CAMPAIGN — ${world.completed.size}/${TOTALS.vaults} VAULTS CLEARED`, ix, y, pal); y += 12;
  VAULTS.forEach((def, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const cx = ix + 24 + col * ((iw - 40) / 5);
    const cy = y + 15 + row * 36;
    const done = world.completed.has(i);
    const current = i === world.vaultIndex;
    const locked = i >= world.unlocked && !done && !current;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7);
    ctx.fillStyle = done ? '#57d9a3' : current ? '#ffd166' : locked ? '#232938' : '#39435c';
    ctx.fill();
    if (current) { ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = done || current ? '#161a24' : pal.dim;
    ctx.font = '800 13px Verdana, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(done ? '✓' : String(i + 1), cx, cy + 5);
    ctx.fillStyle = pal.dim;
    ctx.font = '600 7.5px Verdana, sans-serif';
    ctx.fillText(clip(def.name, 11), cx, cy + 23);
  });
}

function drawMinimap(ctx, world, x, y, w, h, pal) {
  const v = world.vault;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#0b0f18'; ctx.fill();
  ctx.strokeStyle = '#ffffff22'; ctx.stroke();
  const cell = Math.min((w - 16) / v.def.cols, (h - 16) / v.def.rows);
  const ox = x + (w - cell * v.def.cols) / 2, oy = y + (h - cell * v.def.rows) / 2;
  for (let cy = 0; cy < v.def.rows; cy++) for (let cx = 0; cx < v.def.cols; cx++) {
    const k = cellKey(cx, cy);
    const explored = v.explored.has(k);
    ctx.fillStyle = explored ? pal.accent : ((cx + cy) % 2 ? '#232c42' : '#1a2133');
    ctx.globalAlpha = explored ? 0.85 : 1;
    ctx.fillRect(ox + cx * cell + 0.5, oy + cy * cell + 0.5, cell - 1, cell - 1);
  }
  ctx.globalAlpha = 1;
  // thread on the map
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(1.5, cell * 0.35); ctx.lineJoin = 'round';
  ctx.beginPath();
  v.threadPath.forEach((c, i) => {
    const px = ox + (c.x + 0.5) * cell, py = oy + (c.y + 0.5) * cell;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  const dot = (c, colour, r = 0.42) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, Math.max(2.5, cell * r), 0, 7); ctx.fill();
  };
  for (const k of v.keys) if (!k.taken && v.explored.has(cellKey(k.x, k.y))) dot(k, '#ffd166');
  dot(v.exit, v.keysHeld >= v.def.keys ? '#57d9a3' : '#ffd166', 0.5);
  for (const wd of v.wardens) dot({ x: Math.round(wd.x), y: Math.round(wd.y) }, '#ff5347');
  dot(v.player, '#ffffff', 0.48);
  ctx.strokeStyle = '#161a24'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(ox + (v.player.x + 0.5) * cell, oy + (v.player.y + 0.5) * cell, Math.max(2.5, cell * 0.48), 0, 7); ctx.stroke();
}

function drawBanner(ctx, world, L, pal) {
  const v = world.vault;
  if (!world.banner || v.time > world.banner.until || world.state !== 'playing') return;
  const danger = world.banner.kind === 'danger';
  const w = 620, x = L.mazeX + (L.mazeW - w) / 2;
  const y = v.player.py > v.def.rows * 0.66 ? L.mazeY + 14 : L.mazeY + L.mazeH - 82;
  rr(ctx, x, y, w, 66, 14);
  ctx.fillStyle = danger ? '#3d1414e8' : '#14251be8';
  ctx.fill();
  ctx.strokeStyle = danger ? '#ff5347' : '#ffd166';
  ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = danger ? '#ffb3a3' : '#ffd166';
  ctx.font = '800 24px Georgia, serif';
  ctx.fillText(world.banner.title, x + w / 2, y + 30);
  ctx.fillStyle = pal.paper;
  ctx.font = '600 14.5px Verdana, sans-serif';
  ctx.fillText(world.banner.detail, x + w / 2, y + 54);
}

function drawBottomStrip(ctx, world, pal) {
  const v = world.vault;
  panel(ctx, 24, 728, VIEW_W - 48, 56, pal);
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.paper;
  ctx.font = '700 15.5px Verdana, sans-serif';
  const next = nextObjective(v);
  const objective = v.keysHeld >= v.def.keys
    ? `OBJECTIVE: WAY OUT OPEN — follow the gold chevron, ${next.steps} steps to the green arch.`
    : `OBJECTIVE: NEXT ${next.label} — follow the gold chevron, ${next.steps} steps · then the marked WAY OUT.`;
  ctx.fillText(objective, 44, 752);
  ctx.fillStyle = pal.dim;
  ctx.font = '600 13.5px Verdana, sans-serif';
  ctx.fillText('WASD / arrows move · click a corridor to plot a route · F flare · C chalk · Shift dash · R restart · [ ] vault · M mute', 44, 774);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.accent;
  ctx.font = 'italic 700 14px Georgia, serif';
  ctx.fillText('spool +30 thread · lantern = checkpoint · blue gate slams', VIEW_W - 44, 752);
  ctx.fillStyle = pal.dim;
  ctx.font = '600 12.5px Verdana, sans-serif';
  ctx.fillText(`tangles ${v.tangles} · catches ${v.catches} · chain ×${Math.max(1, v.chain)}`, VIEW_W - 44, 774);
}

function drawCompleteOverlay(ctx, world, L, pal, now) {
  const v = world.vault;
  const f = v.finished;
  const w = 640, h = 430;
  const x = L.mazeX + (L.mazeW - w) / 2, y = L.mazeY + (L.mazeH - h) / 2;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#0d1220f2'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 40px Georgia, serif';
  ctx.fillText(world.state === 'campaign-complete' ? 'THE LAST LANTERN IS LIT' : `${v.def.name.toUpperCase()} CLEARED`, x + w / 2, y + 58);
  ctx.fillStyle = pal.paper;
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.fillText(`Grade ${f.grade} · ${formatTime(v.time)} (par ${formatTime(v.parTime)}) · ${v.steps} steps (par ${v.parSteps})`, x + w / 2, y + 90);
  const rows = [
    ['EXIT', `${f.exitGain.toLocaleString('en-US')} = 800 × KEYS ${v.keysHeld} × THREAD ×${f.threadFactor.toFixed(2)} × TIME ×${f.timeFactor.toFixed(2)}`],
    ['MAP', `${f.mapGain} = ${exploredPercent(v)}% mapped × 4`],
    ['THREAD LEFT', `${v.thread} / ${v.threadCap} — unravelling paid it back`],
    ['COSTS PAID', `${v.tangles} tangles · ${v.catches} warden catches`],
    ['VAULT SCORE', v.score.toLocaleString('en-US')],
    ['CAMPAIGN', `${world.completed.size}/${TOTALS.vaults} vaults · total ${world.totalScore.toLocaleString('en-US')}`],
  ];
  rows.forEach(([name, value], i) => {
    const ry = y + 132 + i * 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.dim;
    ctx.font = '800 13px Verdana, sans-serif';
    ctx.fillText(name, x + 44, ry);
    ctx.fillStyle = pal.paper;
    ctx.font = '700 16.5px Verdana, sans-serif';
    ctx.fillText(value, x + 190, ry);
  });
  const pulse = 0.7 + Math.sin(now * 4) * 0.3;
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(87,217,163,${pulse})`;
  ctx.font = '800 21px Georgia, serif';
  ctx.fillText(world.state === 'campaign-complete'
    ? 'Press R to run the 12 vaults again — faster this time.'
    : `Press ENTER for vault ${world.vaultIndex + 2}: ${VAULTS[world.vaultIndex + 1].name}`, x + w / 2, y + h - 34);
}

function clip(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// Click targets in the right panel (tools + campaign dots), in view coords.
export function panelHit(world, L, px, py) {
  const ix = L.panelX + 18, iw = L.panelW - 36;
  // tools row y-range mirrors drawRunPanel's layout arithmetic
  const toolsY = 480; // mirrors drawRunPanel: panel 84 + run/thread/keys/map blocks
  if (py >= toolsY && py <= toolsY + 56) {
    for (let i = 0; i < 3; i++) {
      const tx = ix + i * (iw / 3 + 4), tw = iw / 3 - 8;
      if (px >= tx && px <= tx + tw) return ['flare', 'chalk', 'dash'][i];
    }
  }
  const campaignY = 634;
  VAULTS.forEach(() => {});
  for (let i = 0; i < VAULTS.length; i++) {
    const col = i % 6, row = Math.floor(i / 6);
    const cx = ix + 24 + col * ((iw - 40) / 5);
    const cy = campaignY + 15 + row * 36;
    if ((px - cx) ** 2 + (py - cy) ** 2 <= 18 ** 2) return `vault:${i}`;
  }
  return null;
}
