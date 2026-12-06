import { input, virtual } from './Input.js';
import { readPad, BUTTON } from './Pad.js';
const KEYS = { left: ['A', 'LEFT'], right: ['D', 'RIGHT'], up: ['W', 'UP'], down: ['S', 'DOWN'], act: ['E', 'SPACE', 'ENTER'], back: ['Q', 'BACKSPACE'], menu: ['ESC', 'P'], slot1: ['ONE'], slot2: ['TWO'], slot3: ['THREE'], slot4: ['FOUR'], slot5: ['FIVE'], prevSlot: [], nextSlot: [], chat: [] };
const PADB = { up: BUTTON.UP, down: BUTTON.DOWN, left: BUTTON.LEFT, right: BUTTON.RIGHT, act: BUTTON.A, back: BUTTON.B, menu: BUTTON.START, prevSlot: BUTTON.LB, nextSlot: BUTTON.RB, chat: BUTTON.X };
const DIRS = ['left', 'right', 'up', 'down'];
// These act once per press. Phaser gives every scene its own keys, which all start "up", so a key still held
// from another screen looks new when the keyboard auto-repeats. They count only after a fresh physical press.
const ONE_SHOT = ['act', 'back', 'menu', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'prevSlot', 'nextSlot', 'chat'];
const pressedAt = {}; // keyCode -> time of the last real key press (auto-repeat excluded)
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (!e.repeat) pressedAt[e.keyCode] = performance.now(); }, true);

export default class Controls {
  constructor(scene) {
    this.scene = scene; this.keys = {}; this.cur = {}; this.prev = {}; this.rep = {}; this.hold = {}; this.move = { x: 0, y: 0 }; this.last = performance.now(); this.readAt = this.last;
    Object.entries(KEYS).forEach(([n, list]) => { this.keys[n] = list.map((k) => scene.input.keyboard.addKey(k)); });
    // after unpausing, whatever closed the pause menu must not also act here
    const onResume = () => this.sync();
    scene.events.on('resume', onResume); scene.events.once('shutdown', () => scene.events.off('resume', onResume));
    this.sync();
  }
  get usingPad() { return input.device === 'pad'; }
  get usingTouch() { return input.device === 'touch'; }
  compute() {
    const readAt = performance.now(), c = {};
    const p = input.dialogOpen ? null : readPad();
    Object.keys(KEYS).forEach((n) => {
      const once = ONE_SHOT.includes(n);
      let d = this.keys[n].some((k) => k.isDown && (!once || (pressedAt[k.keyCode] || 0) > this.since));
      if (p && p.b[PADB[n]]) d = true;
      // on-screen buttons: held down, or tapped since this screen last looked
      const at = virtual.at[n] || 0;
      if ((virtual.held[n] && (!once || at > this.since)) || (at > this.readAt && at > this.since)) d = true;
      c[n] = d && !input.dialogOpen;
    });
    const ax = p ? p.lx : 0, ay = p ? p.ly : 0;
    if (ax < -0.5) c.left = true; if (ax > 0.5) c.right = true; if (ay < -0.5) c.up = true; if (ay > 0.5) c.down = true;
    this.cur = c; this.readAt = readAt;
    let mx = (c.right ? 1 : 0) - (c.left ? 1 : 0), my = (c.down ? 1 : 0) - (c.up ? 1 : 0);
    if (ax || ay) { mx = ax; my = ay; }
    if (virtual.move.x || virtual.move.y) { mx = virtual.move.x; my = virtual.move.y; }
    this.move = input.dialogOpen ? { x: 0, y: 0 } : { x: mx, y: my };
  }
  // call when this screen takes over: presses made before now belong to whatever was on top
  sync() { this.since = performance.now(); this.compute(); this.prev = { ...this.cur }; this.rep = {}; this.hold = {}; this.last = performance.now(); }
  update() {
    const now = performance.now(), dt = (now - this.last) / 1000; this.last = now;
    this.prev = this.cur; this.compute();
    DIRS.forEach((n) => {
      let r = false;
      if (this.cur[n] && !this.prev[n]) { r = true; this.hold[n] = 0; }
      else if (this.cur[n]) { const h = this.hold[n] || 0, nh = h + dt; if (nh > 0.4 && (h <= 0.4 || Math.floor((nh - 0.4) / 0.12) > Math.floor((h - 0.4) / 0.12))) r = true; this.hold[n] = nh; }
      this.rep[n] = r;
    });
  }
  down(n) { return !!this.cur[n]; }
  pressed(n) { if (DIRS.includes(n)) return !!this.rep[n]; return !!this.cur[n] && !this.prev[n]; }
}
