// Which controls the player is using, the on-screen (touch) buttons' state, and look settings.
const load = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch (e) { return fallback; } };
const save = (key, v) => { try { localStorage.setItem(key, String(v)); } catch (e) { /* ignore */ } };
const hasWindow = typeof window !== 'undefined';
const startsTouch = hasWindow && window.matchMedia?.('(pointer: coarse)').matches;

export const MODES = ['auto', 'kb', 'pad', 'touch'];
export const MODE_NAMES = { auto: 'Auto', kb: 'Keyboard + mouse', pad: 'Controller', touch: 'Touch' };

export const input = {
  choice: MODES.includes(load('yoru-input', 'auto')) ? load('yoru-input', 'auto') : 'auto',
  last: startsTouch ? 'touch' : 'kb', // what was used most recently
  lastTouch: -1e9,
  dialogOpen: false, // a pop-up owns the controls
  padSpeed: Number(load('yoru-pad-speed', '1')) || 1,
  invertY: load('yoru-pad-invert', 'off') === 'on',
  get device() { return this.choice === 'auto' ? this.last : this.choice; },
  used(kind) { if (this.last !== kind) { this.last = kind; if (hasWindow && document.body) document.body.style.cursor = kind === 'pad' ? 'none' : ''; } },
  nextMode(d = 1) { this.choice = MODES[(MODES.indexOf(this.choice) + d + MODES.length) % MODES.length]; save('yoru-input', this.choice); },
  changePadSpeed(d = 1) { let v = Math.round((this.padSpeed + d * 0.2) * 10) / 10; if (v > 2.4) v = 0.4; if (v < 0.4) v = 2.4; this.padSpeed = v; save('yoru-pad-speed', v); },
  toggleInvert() { this.invertY = !this.invertY; save('yoru-pad-invert', this.invertY ? 'on' : 'off'); }
};

// The touch buttons. `at` remembers when each was pressed, so a tap shorter than one frame still counts.
export const virtual = {
  held: {}, at: {}, move: { x: 0, y: 0 },
  press(n) { if (!this.held[n]) { this.held[n] = true; this.at[n] = performance.now(); } },
  release(n) { this.held[n] = false; },
  clear() { this.held = {}; this.move = { x: 0, y: 0 }; }
};

if (hasWindow) {
  window.addEventListener('keydown', () => input.used('kb'), true);
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { input.lastTouch = performance.now(); input.used('touch'); } else if (e.pointerType === 'mouse' && performance.now() - input.lastTouch > 900) input.used('kb'); }, true);
  window.addEventListener('touchstart', () => { input.lastTouch = performance.now(); input.used('touch'); }, { capture: true, passive: true });
  window.addEventListener('mousemove', (e) => { if ((Math.abs(e.movementX) > 2 || Math.abs(e.movementY) > 2) && performance.now() - input.lastTouch > 900) input.used('kb'); });
}
