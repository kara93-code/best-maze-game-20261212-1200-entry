// input.js — keyboard + mouse. Held direction, one-shot tool keys, and
// click targets converted through the render layout.

const KEY_DIRS = {
  ArrowUp: 'N', KeyW: 'N',
  ArrowRight: 'E', KeyD: 'E',
  ArrowDown: 'S', KeyS: 'S',
  ArrowLeft: 'W', KeyA: 'W',
};

export function createInput(canvas, handlers) {
  const held = [];
  const input = { dir: null, dash: false };
  const refresh = () => { input.dir = held.length ? held[held.length - 1] : null; };

  window.addEventListener('keydown', (e) => {
    handlers.onGesture();
    const dir = KEY_DIRS[e.code];
    if (dir) {
      e.preventDefault();
      if (!held.includes(dir)) held.push(dir);
      refresh();
      handlers.onManualMove();
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.dash = true;
    if (e.repeat) return;
    if (e.code === 'KeyF') handlers.onFlare();
    else if (e.code === 'KeyC') handlers.onChalk();
    else if (e.code === 'KeyR') handlers.onRestart();
    else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); handlers.onAdvance(); }
    else if (e.code === 'KeyM') handlers.onMute();
    else if (e.code === 'BracketLeft') handlers.onVaultStep(-1);
    else if (e.code === 'BracketRight') handlers.onVaultStep(1);
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEY_DIRS[e.code];
    if (dir) {
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
      refresh();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.dash = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    handlers.onGesture();
    const rect = canvas.getBoundingClientRect();
    handlers.onClick(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  });
  return input;
}
