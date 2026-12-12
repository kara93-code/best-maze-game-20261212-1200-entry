// audio.js — original WebAudio blips, generated in code. No audio files,
// no network. Created lazily on the first user gesture (browser policy).

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

const NOTES = {
  bump: [110, 0.06, 'square', 0.05],
  deny: [140, 0.14, 'sawtooth', 0.06],
  key: [880, 0.16, 'sine', 0.12],
  spool: [620, 0.12, 'triangle', 0.10],
  lantern: [520, 0.20, 'sine', 0.10],
  flare: [1180, 0.22, 'triangle', 0.10],
  chalk: [340, 0.07, 'square', 0.05],
  tangle: [180, 0.22, 'sawtooth', 0.09],
  ember: [240, 0.16, 'sawtooth', 0.07],
  catch: [90, 0.35, 'sawtooth', 0.14],
  finish: [784, 0.45, 'sine', 0.14],
};

export function playSound(name) {
  if (!ctx || muted) return;
  const spec = NOTES[name];
  if (!spec) return;
  const [freq, dur, type, gain] = spec;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (name === 'key' || name === 'finish') osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
  if (name === 'catch' || name === 'tangle') osc.frequency.exponentialRampToValueAtTime(freq * 0.6, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  if (name === 'finish') {
    for (const [i, f] of [523, 659, 784, 1046].entries()) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.09, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.4);
      o.connect(g).connect(ctx.destination);
      o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.45);
    }
  }
}
