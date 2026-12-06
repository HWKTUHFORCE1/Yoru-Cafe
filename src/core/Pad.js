// Reads the controller straight from the browser and returns it in the standard layout.
// This copes with the things that commonly break a right stick, especially on Linux:
//  - controllers without the standard mapping, where axis 2 is a trigger that rests at -1
//    (read as the right stick, that spins the camera on its own),
//  - a second "device" for a gamepad's motion sensors or touchpad that is never at rest,
//  - the real controller not being the first one in the list,
//  - stick drift.
import { input } from './Input.js';

export const BUTTON = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const NOT_A_PAD = /motion|accelerometer|gyro|sensor|touchpad|trackpad|touch pad|keyboard|mouse/i;
const SONY = /054c|sony|dualshock|dualsense|playstation/i;
const DEAD = 0.2;

const centred = new Map(); // "pad:axis" -> this axis has been seen at rest, so it can be trusted
let activeIndex = null, cache = null, cacheAt = -1, waitRelease = false;

function candidates() {
  const list = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  return Array.from(list || []).filter((p) => p && p.connected !== false && p.axes.length >= 2 && p.buttons.length >= 4 && !NOT_A_PAD.test(p.id));
}

// where this controller keeps its right stick and buttons
export function layoutOf(p) {
  if (p.mapping === 'standard' || p.axes.length < 5) return { name: 'standard', rx: 2, ry: 3 };
  // the usual raw layout: LX LY LT RX RY RT, then the D-pad as two more axes
  const sony = SONY.test(p.id);
  const buttons = sony ? [0, 1, 3, 2, 4, 5, 6, 7, 8, 9, 16, 10, 11] : [0, 1, 2, 3, 4, 5, 8, 9, 16, 10, 11];
  return { name: 'raw', rx: 3, ry: 4, buttons, hat: p.axes.length >= 8 ? [6, 7] : null };
}

const down = (b) => !!b && (b.pressed || b.value > 0.5);

// radial dead zone, rescaled so movement starts gently from zero; `curve` adds fine control near the centre
export function stick(x, y, curve = 1) {
  const m = Math.hypot(x, y);
  if (m < DEAD) return [0, 0];
  const k = Math.min(1, (m - DEAD) / (0.95 - DEAD)) ** curve / m;
  return [x * k, y * k];
}

function convert(p) {
  const L = layoutOf(p), raw = (i) => (Number.isFinite(p.axes[i]) ? p.axes[i] : 0);
  const trusted = (i) => { const key = `${p.index}:${p.id}:${i}`; if (Math.abs(raw(i)) < 0.25) centred.set(key, true); return centred.has(key) ? raw(i) : 0; };
  const b = new Array(17).fill(false);
  p.buttons.forEach((btn, i) => { const to = L.buttons ? L.buttons[i] : i; if (to !== undefined && to < 17 && down(btn)) b[to] = true; });
  if (L.hat) {
    const [h, v] = L.hat;
    if (raw(h) < -0.5) b[BUTTON.LEFT] = true; if (raw(h) > 0.5) b[BUTTON.RIGHT] = true;
    if (raw(v) < -0.5) b[BUTTON.UP] = true; if (raw(v) > 0.5) b[BUTTON.DOWN] = true;
  }
  const [lx, ly] = stick(raw(0), raw(1)), [rx, ry] = stick(trusted(L.rx), trusted(L.ry), 1.6);
  return { lx, ly, rx, ry, b, id: p.id, index: p.index, layout: L.name, axes: Array.from(p.axes) };
}

// The controller being used right now, or null.
export function readPad() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (now - cacheAt < 4) return cache;
  cacheAt = now;
  const pads = candidates().map(convert);
  const busy = pads.find((s) => s.b.some(Boolean) || Math.hypot(s.lx, s.ly) > 0.5 || Math.hypot(s.rx, s.ry) > 0.35);
  if (busy) { activeIndex = busy.index; input.used('pad'); }
  let s = pads.find((x) => x.index === activeIndex) || pads.find((x) => x.layout === 'standard') || pads[0] || null;
  if (s && waitRelease) { if (s.b.some(Boolean)) s = { ...s, b: s.b.map(() => false) }; else waitRelease = false; }
  cache = s;
  return s;
}
// ignore buttons until they are all let go, so the press that closed a pop-up does nothing else
export function holdPadUntilRelease() { waitRelease = true; cacheAt = -1; }
