// main.js — boot, fixed-step loop, wiring between input, world, render,
// hud and audio. Boots straight into a playable vault (no menu wall).

import { createWorld, startVault, updateWorld, useFlare, useChalk, clickCell, settleStep } from './world.js';
import { drawScene, computeLayout, VIEW_W, VIEW_H } from './render.js';
import { drawHud, panelHit } from './hud.js';
import { createInput } from './input.js';
import { ensureAudio, playSound, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import { VAULTS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const world = createWorld();
world.settleStep = () => settleStep(world);
startVault(world, 0);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(world, shot);

let layout = computeLayout(world.vault);
let muted = false;

function announce(text) { status.textContent = text; }

const input = createInput(canvas, {
  onGesture: ensureAudio,
  onManualMove() { world.vault.autoPath = []; },
  onFlare() { if (useFlare(world)) announce('Flare fired: map filled, wardens stunned.'); },
  onChalk() { if (useChalk(world)) announce('Chalk mark placed.'); },
  onRestart() {
    startVault(world, world.state === 'campaign-complete' ? 0 : world.vaultIndex);
    if (world.state === 'playing' && world.vaultIndex === 0) { /* fresh run */ }
    announce(`Vault ${world.vaultIndex + 1} restarted.`);
  },
  onAdvance() {
    if (world.state === 'complete') {
      startVault(world, Math.min(VAULTS.length - 1, world.vaultIndex + 1));
      announce(`Vault ${world.vaultIndex + 1}: ${world.vault.def.name}.`);
    } else if (world.state === 'campaign-complete') {
      world.completed.clear();
      world.totalScore = 0;
      startVault(world, 0);
    }
  },
  onMute() { muted = toggleMute(); announce(muted ? 'Sound off.' : 'Sound on.'); },
  onVaultStep(step) {
    const next = world.vaultIndex + step;
    if (next >= 0 && next < world.unlocked && next < VAULTS.length) {
      startVault(world, next);
      announce(`Vault ${next + 1}: ${world.vault.def.name}.`);
    }
  },
  onClick(px, py, cssW, cssH) {
    const vx = (px / cssW) * VIEW_W;
    const vy = (py / cssH) * VIEW_H;
    const hit = panelHit(world, layout, vx, vy);
    if (hit === 'flare') { useFlare(world); return; }
    if (hit === 'chalk') { useChalk(world); return; }
    if (hit === 'dash') { announce('Hold Shift to dash.'); return; }
    if (hit && hit.startsWith('vault:')) {
      const i = Number(hit.slice(6));
      if (i < world.unlocked) startVault(world, i);
      return;
    }
    const { cx, cy } = layout.cellAt(vx, vy);
    if (clickCell(world, cx, cy)) announce('Route plotted to the marked cell.');
  },
});

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = Math.round(VIEW_W * scale * dpr);
  canvas.height = Math.round(VIEW_H * scale * dpr);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let paints = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) updateWorld(world, dt, input);
  else updateWorld(world, 0, { dir: null, dash: false });
  while (world.soundQueue.length) playSound(world.soundQueue.shift());

  const scaleX = canvas.width / VIEW_W;
  const scaleY = canvas.height / VIEW_H;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  layout = drawScene(ctx, world, shot ? 12.34 : now);
  drawHud(ctx, world, layout, shot ? 12.34 : now);
  paints += 1;
  if (paints >= 2) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
