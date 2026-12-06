// First-person 3D for every area. The Phaser scenes still run all the game logic;
// this reads the awake scene's state every frame and draws it underneath the HUD.
import { Renderer, M4 } from './renderer.js';
import { CafeView } from './cafeView.js';
import { OutdoorView } from './outdoorView.js';
import { RideView } from './rideView.js';
import { buildActors } from './actors.js';
import { Save } from '../core/SaveManager.js';
import { Multiplayer } from '../core/Multiplayer.js';
import { Presence, AREA_NAMES } from '../core/Presence.js';
import { settings, Limiter, Meter, Governor, BUILD } from './performance.js';
import { CJK } from '../ui/ui.js';
import { input, virtual } from '../core/Input.js';
import { readPad, BUTTON } from '../core/Pad.js';

const FOV = 66 * Math.PI / 180, REACH = 64, MAX_PARTICLES = 700;
// what you look at when using each café station (keyed by its 2D interaction point)
const FOCUS = {
  '540,172': [540, 44, 150], '436,172': [436, 44, 150], '496,172': [496, 40, 156], '520,192': [520, 24, 222], '606,190': [612, 42, 218],
  '606,176': [606, 48, 156], '392,174': [392, 22, 155], '350,174': [350, 34, 150], '424,246': [424, 28, 220], '197,162': [197, 55, 141], '214,338': [214, 5, 342]
};
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// the empty café shown behind the title menu
const TITLE_STATE = {
  player: { x: 320, y: 320 }, customers: { list: [] }, remotePlayers: new Map(), pets: [], floorBoxes: [],
  oven: [{ item: null }], toaster: { item: null }, carry: null
};

// camera-facing soft dots: steam, dust, lamp halos
function particleBuffer(core) {
  const data = new Float32Array(8 * MAX_PARTICLES); let n = 0;
  return {
    reset() { n = 0; },
    push(x, y, z, size, c, a) { if (n < MAX_PARTICLES && a > 0.004) { data.set([x, y, z, size, c[0], c[1], c[2], a], n * 8); n++; } },
    flush(vp, additive) { core.R.drawParticles(vp, data, n, additive); n = 0; }
  };
}

class View3DClass {
  constructor() {
    this.entries = new Map(); this.current = null; this.ready = false; this.failed = null; this.yaw = 0; this.pitch = -0.06;
    this.bob = 0; this.fade = 1; this.fadeDir = 0; this.clicked = false; this.target = null; this.resumeLock = false; this.lastTouch = 0;
    this.camPos = null; this.prevPos = { x: 0, y: 0 };
    this.limiter = new Limiter(); this.meter = new Meter(); this.governor = new Governor(); this.presetShown = -1; this.warned = false;
    let sens = 1; try { sens = Number(localStorage.getItem('yoru-3d-sens')) || 1; } catch (e) { /* ignore */ }
    this.sens = sens;
  }

  init(game) {
    if (this.ready || this.failed) return;
    this.game = game;
    const host = game.canvas.parentElement;
    host.style.position = 'relative';
    const layer = (z) => { const c = document.createElement('canvas'); Object.assign(c.style, { position: 'absolute', left: '0', top: '0', zIndex: String(z), pointerEvents: 'none', display: 'none' }); host.appendChild(c); return c; };
    this.canvas = layer(0); this.overlay = layer(1); this.canvas.style.imageRendering = 'auto'; this.overlay.style.imageRendering = 'auto';
    Object.assign(game.canvas.style, { position: 'relative', zIndex: '2' });
    this.ctx = this.overlay.getContext('2d');
    try {
      this.R = new Renderer(this.canvas);
      this.actors = buildActors(this.R);
      this.cafe = new CafeView(this.R, game.textures, this.actors);
      this.outdoors = new Map();
    } catch (e) {
      console.error(e); this.failed = e; return;
    }
    this.particles = particleBuffer(this);
    this.bindInput();
    // a software renderer cannot reach playable speed, so say so on screen
    const gl = this.R.gl, info = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    this.software = /swiftshader|llvmpipe|softpipe|software/i.test(this.gpu);
    console.info(`Yoru Cafe 3D is drawing with: ${this.gpu}`);
    this.ready = true; this.last = performance.now();
    // the frame limit belongs to the 3D picture; in 2D the counter just watches the screen refresh
    const loop = (now) => { if (!this.three || this.limiter.ready(now, settings.limit)) this.frame(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // kind: 'cafe', 'outdoor' or 'title'. Returns false only without WebGL2.
  attach(scene, kind = 'cafe', yaw = 0) {
    this.init(scene.game);
    if (!this.ready) return false;
    let view = this.cafe;
    if (kind === 'ride') {
      try { this.rideView ||= new RideView(this.R, this.actors); } catch (e) { console.error(e); return false; }
      view = this.rideView;
    }
    if (kind === 'outdoor') {
      try {
        if (!this.outdoors.has(scene.skey)) this.outdoors.set(scene.skey, new OutdoorView(this.R, scene.game.textures, scene, this.actors));
      } catch (e) { console.error(e); return false; }
      view = this.outdoors.get(scene.skey);
    }
    this.entries.set(scene, { kind, view });
    this.target = null; this.resumeLock = false; this.face(yaw); this.fade = 0; this.fadeDir = 1;
    return true;
  }
  // the player's choice between first person and the original 2D look
  get three() { return settings.mode === '3d'; }
  toggleMode() {
    if (!this.ready) { this.game?.events.emit('toast', '3D needs WebGL2, which is not available here.'); return false; }
    this.pendingSeason?.(); this.pendingSeason = null; // do not lose a season change that was fading
    settings.toggleMode();
    this.unlock(); this.resumeLock = false; this.clicked = false; this.target = null; this.camPos = null; this.fade = 1; this.fadeDir = 0;
    this.governor.pause(performance.now()); this.meter.reset(performance.now()); this.meter.fps = 0;
    this.game.events.emit('view-mode');
    return true;
  }
  detach(scene) { this.entries.delete(scene); if (this.current?.scene === scene) { this.current = null; this.unlock(); } }
  face(yaw) { this.yaw = yaw; this.pitch = -0.04; this.camPos = null; }

  // the attached scene that is awake right now
  find() { for (const [scene, e] of this.entries) if (scene.sys.isActive() || scene.sys.isPaused()) return { scene, ...e }; return null; }
  get scene() { return this.current?.scene || null; }
  get visible() { return !!this.current; }
  get playing() { const c = this.current; return this.three && !!c && c.kind !== 'title' && c.scene.sys.isActive() && !c.scene.modal && !this.chatOpen(); }
  get locked() { return document.pointerLockElement === this.game?.canvas; }
  chatOpen() { return input.dialogOpen || document.activeElement?.tagName === 'INPUT'; }
  lock() { if (!this.locked) { try { const p = this.game.canvas.requestPointerLock(); p?.catch?.(() => {}); } catch (e) { /* ignore */ } } }
  unlock() { if (this.locked) { this.selfUnlock = true; document.exitPointerLock(); } }
  consumeClick() { const c = this.clicked; this.clicked = false; return c; }

  bindInput() {
    const cv = this.game.canvas;
    cv.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !this.playing || performance.now() - this.lastTouch < 900) return;
      if (this.locked) this.clicked = true; else this.lock();
    });
    // Esc while the mouse is captured only releases the mouse; the browser never passes that key to the game.
    // So a release the game did not ask for means the player wants the pause menu.
    document.addEventListener('pointerlockchange', () => {
      if (this.locked) { this.selfUnlock = false; return; }
      if (this.selfUnlock) { this.selfUnlock = false; return; }
      const c = this.current, sc = c?.scene, key = sc?.skey || sc?.scene?.key;
      if (!this.three || !c || !this.playing || !['Cafe', 'Town', 'City', 'Bamboo'].includes(key) || sc.scene.manager.isActive('Pause')) return;
      sc.scene.launch('Pause', { from: key });
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.playing) return;
      this.look(e.movementX * 0.0023 * this.sens, -e.movementY * 0.0023 * this.sens);
    });
    window.addEventListener('keydown', (e) => {
      if (!this.visible || this.chatOpen()) return;
      const { kind, scene } = this.current;
      if (e.code === 'KeyV' && !e.repeat && scene.sys.isActive() && !scene.modal && !scene.busy) {
        this.toggleMode();
        if (kind === 'title') scene.scene.restart(); else this.game.events.emit('toast', this.three ? '3D view' : '2D view');
      }
      if (kind === 'title') return;
      if (e.code === 'KeyG' && this.three) this.game.events.emit('toast', `Graphics: ${settings.nextPreset()}`);
      if (e.code === 'KeyF' && this.three) this.game.events.emit('toast', `Frame rate limit: ${settings.nextLimit()} FPS`);
      if (e.code === 'KeyH') settings.toggleCounter();
      if (this.three && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
        this.changeSensitivity(e.code === 'BracketRight' ? 0.1 : -0.1);
        this.game.events.emit('toast', `Mouse sensitivity: ${this.sens.toFixed(1)}`);
      }
    });
    // touch: drag on the picture to look around
    let drag = null;
    cv.addEventListener('touchstart', (e) => {
      this.lastTouch = performance.now();
      for (const t of e.changedTouches) {
        drag = { id: t.identifier, x: t.clientX, y: t.clientY }; // the buttons sit on their own layer above
      }
    }, { passive: true });
    cv.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) if (drag?.id === t.identifier) {
        if (this.playing) this.look((t.clientX - drag.x) * 0.006 * this.sens, -(t.clientY - drag.y) * 0.005 * this.sens);
        drag.x = t.clientX; drag.y = t.clientY;
      }
    }, { passive: true });
    cv.addEventListener('touchend', () => { this.lastTouch = performance.now(); drag = null; }, { passive: true });
  }
  changeSensitivity(d) {
    this.sens = Math.round(Math.min(3, Math.max(0.3, this.sens + d)) * 10) / 10;
    try { localStorage.setItem('yoru-3d-sens', this.sens.toFixed(2)); } catch (err) { /* ignore */ }
  }
  look(dx, dy) { this.yaw = wrapAngle(this.yaw + dx); this.pitch = Math.max(-1.15, Math.min(1.0, this.pitch + dy)); }

  // Turns the 2D control state into camera-relative movement for Player.update.
  controls(ctrl, dt) {
    const key = (n, i) => (ctrl.keys[n][i].isDown ? 1 : 0);
    let strafe = key('right', 0) - key('left', 0);
    let fwd = (ctrl.down('up') ? 1 : 0) - (ctrl.down('down') ? 1 : 0);
    let turn = key('right', 1) - key('left', 1), tilt = 0, speed = 1;
    const pad = input.dialogOpen ? null : readPad();
    if (pad) {
      const dpad = (i) => (pad.b[i] ? 1 : 0);
      strafe += dpad(BUTTON.RIGHT) - dpad(BUTTON.LEFT) + pad.lx;
      if (!fwd) fwd = -pad.ly;
      if (pad.rx || pad.ry) { turn = pad.rx; tilt = pad.ry * (input.invertY ? 1 : -1); speed = input.padSpeed * 1.25; }
    }
    if (virtual.move.x || virtual.move.y) { strafe = virtual.move.x; fwd = -virtual.move.y; }
    if (this.playing && (turn || tilt)) this.look(turn * 2.4 * speed * dt, tilt * 1.7 * speed * dt);
    strafe = Math.max(-1, Math.min(1, strafe)); fwd = Math.max(-1, Math.min(1, fwd));
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return { move: { x: s * fwd + c * strafe, y: -c * fwd + s * strafe } };
  }
  // eases the camera toward something worth seeing, such as the train pulling in
  turnToward(yaw, pitch, dt) {
    const k = Math.min(1, dt * 2.4);
    this.yaw = wrapAngle(this.yaw + wrapAngle(yaw - this.yaw) * k); this.pitch += (pitch - this.pitch) * k;
  }
  // The 2D facing that matches the camera, used by other players' screens.
  facingDir() { const a = wrapAngle(this.yaw), q = Math.PI / 4; return Math.abs(a) <= q ? 'up' : Math.abs(a) >= 3 * q ? 'down' : a > 0 ? 'right' : 'left'; }

  // Pick what you are looking at, among the things within reach of this scene's player.
  pick(list, scene) {
    const p = scene.player, eye = this.entries.get(scene)?.view.eye || 50;
    let best = null, score = Infinity;
    for (const o of list) {
      const f = o.focus || FOCUS[`${o.x},${o.y}`] || [o.x, o.h ?? 14, o.y];
      const dx = f[0] - p.x, dz = f[2] - (p.y - 3), dist = Math.hypot(dx, dz);
      if (dist > (o.reach || REACH)) continue;
      const ha = Math.abs(wrapAngle(Math.atan2(dx, -dz) - this.yaw));
      if (ha > (dist < 14 ? 1.7 : 0.8)) continue;
      const va = Math.abs(Math.atan2(f[1] - eye, Math.max(dist, 12)) - this.pitch);
      const s = ha + va * 0.4 + dist / 130 - (o.priority || 0);
      if (s < score) { score = s; best = o; o.focus = f; }
    }
    return best;
  }

  fadeSeason(apply) { this.fadeDir = -1; this.pendingSeason = apply; }

  /* ---------------- per frame ---------------- */
  frame(now) {
    const interval = Math.max(0, now - this.last), dt = Math.min(0.05, interval / 1000); this.last = now;
    const previous = this.current?.scene;
    this.current = this.find();
    if (this.current && previous !== this.current.scene) { this.camPos = null; this.target = null; this.fade = 0; this.fadeDir = 1; this.pendingSeason = null; this.governor.pause(now); }
    const disp = this.current && this.three ? 'block' : 'none';
    if (this.canvas.style.display !== disp) this.canvas.style.display = disp;
    const labels = this.current ? 'block' : 'none';
    if (this.overlay.style.display !== labels) this.overlay.style.display = labels;
    // in 2D only the FPS counter and room list are drawn, above the game instead of under it
    const z = this.three ? '1' : '3';
    if (this.overlay.style.zIndex !== z) this.overlay.style.zIndex = z;
    if (!this.current) { if (this.entries.size === 0) this.resumeLock = false; this.unlock(); return; }
    if (!this.three) { this.unlock(); this.meter.frame(now, interval); this.place(); this.drawFlat(); return; }
    // free the cursor for menus and chat, then take it back when they close
    if (!this.playing) { if (this.locked) { this.resumeLock = this.current.kind !== 'title'; this.unlock(); } this.clicked = false; }
    else if (this.resumeLock) { this.resumeLock = false; this.lock(); }
    this.applyPreset(now);
    this.meter.frame(now, interval);
    this.governor.frame(now, interval, settings.limit, this.maxHeight);
    if (this.governor.struggling >= 6 && settings.limit === 60 && !this.warned) { this.warned = true; this.game.events.emit('toast', 'Struggling to hold 60 FPS. Press F for a steady 30, or G for Battery saver.'); }
    this.resize();
    this.render(now / 1000, dt);
  }

  applyPreset(now) {
    if (this.presetShown === settings.preset && this.limitShown === settings.limit) return;
    const q = settings.quality;
    this.presetShown = settings.preset; this.limitShown = settings.limit; this.warned = false;
    Object.assign(this.R.quality, { lights: q.lights, density: q.density, bloomPasses: q.bloomPasses, rays: q.rays, effects: q.effects, aa: q.aa, anime: !!q.anime, shadows: q.shadows || 0 });
    this.governor.reset(q.ladder, q.start, now);
  }

  // keeps both extra canvases exactly over the game
  place() {
    const gc = this.game.canvas, w = gc.offsetWidth, h = gc.offsetHeight;
    [this.canvas, this.overlay].forEach((c) => { c.style.left = `${gc.offsetLeft}px`; c.style.top = `${gc.offsetTop}px`; c.style.width = `${w}px`; c.style.height = `${h}px`; });
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25), lw = Math.round(w * dpr), lh = Math.round(h * dpr);
    if (this.overlay.width !== lw || this.overlay.height !== lh) { this.overlay.width = lw; this.overlay.height = lh; }
  }

  drawFlat() {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.overlay.width, this.overlay.height);
    g.setTransform(this.overlay.width / 640, 0, 0, this.overlay.height / 360, 0, 0);
    this.drawStats(this.current.kind === 'title');
  }

  resize() {
    const gc = this.game.canvas, w = gc.offsetWidth, h = gc.offsetHeight, q = settings.quality;
    this.place();
    this.maxHeight = Math.max(240, Math.round(h * (window.devicePixelRatio || 1)));
    // the 3D canvas is exactly the internal size; the browser scales it up to the window
    const rh = Math.max(1, Math.round(q.retro ? q.ladder[0] : this.governor.height(this.maxHeight))), rw = Math.max(1, Math.round(rh * w / h));
    if (this.canvas.width !== rw || this.canvas.height !== rh) { this.canvas.width = rw; this.canvas.height = rh; }
    this.canvas.style.imageRendering = q.retro ? 'pixelated' : 'auto';
    this.R.makeTargets(rw, rh, q.samples);
  }

  render(t, dt) {
    const { scene, view, kind } = this.current, title = kind === 'title';
    const S = title ? TITLE_STATE : scene;
    if (this.fadeDir) {
      this.fade = Math.max(0, Math.min(1, this.fade + this.fadeDir * dt * 1.8));
      if (this.fadeDir < 0 && this.fade === 0) { this.pendingSeason?.(); this.pendingSeason = null; this.fadeDir = 1; }
      else if (this.fadeDir > 0 && this.fade === 1) this.fadeDir = 0;
    }
    const p = S.player;
    if (!this.camPos) { this.camPos = true; this.prevPos = { x: p.x, y: p.y }; this.speed = 0; this.amp = 0; }
    const moved = Math.hypot(p.x - this.prevPos.x, p.y - this.prevPos.y); this.prevPos = { x: p.x, y: p.y };
    const speed = moved < 40 ? Math.min(110, moved / Math.max(dt, 0.001)) : 0;
    this.amp += ((speed > 4 ? 1 : 0) - this.amp) * Math.min(1, dt * 10);
    if (this.playing && kind !== 'ride') this.bob += speed * dt * 0.13;
    const bobY = Math.sin(this.bob) * (view.eye / 50) * this.amp;
    let cam = [p.x, view.eye + bobY + Math.sin(t * 1.4) * 0.12, p.y - 3], yaw = this.yaw, pitch = this.pitch;
    if (kind === 'ride') { // the rattle of the carriage
      const r = scene.ride.speed; cam[1] += Math.sin(t * 23) * 0.11 * r + Math.sin(t * 8.3) * 0.16 * r; cam[2] += Math.sin(t * 5.1) * 0.12 * r;
    }
    if (title) { // a slow drift through the café behind the menu
      const a = t * 0.11;
      cam = [320 + Math.sin(a) * 165, 66 + Math.sin(a * 1.7) * 5, 336 + Math.cos(a * 0.8) * 10]; yaw = -Math.sin(a) * 0.5; pitch = -0.07;
    }
    const aspect = this.canvas.width / this.canvas.height;
    const fovy = aspect < 1.4 ? 2 * Math.atan(Math.tan(FOV / 2) * 1.4 / aspect) : FOV;
    const vp = M4.mul(M4.perspective(fovy, aspect, 1.2, view.far), M4.view(cam[0], cam[1], cam[2], yaw, pitch));
    this.vp = vp; this.cam = cam;
    const winter = (title ? scene.titleSeason : Save.data.season) === 'winter';

    const extra = view.draw(this, S, { t, dt, winter, vp, cam, yaw, pitch, fovy, aspect, bobY, me: { amp: this.amp, speed } });

    const q = settings.quality;
    this.R.end({ time: t, retro: q.retro, bloom: q.bloom, winter, fade: this.fade, moon: extra?.moon, near: 1.2, far: view.far });
    this.drawOverlay(S, view, title);
  }

  project(x, y, z) {
    const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w < 3) return null;
    const px = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, py = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    if (Math.abs(px) > 1.15 || Math.abs(py) > 1.15) return null;
    return [(px + 1) / 2 * 640, (1 - py) / 2 * 360, w];
  }

  // names over other players' heads
  nameTags(list, height) {
    list.forEach((p) => {
      const dist = Math.hypot(p.x - this.cam[0], p.z - this.cam[2]); if (dist > 600) return;
      const s = this.project(p.x, height, p.z); if (s) this.tag(s[0], s[1], [p.name || 'Barista'], { bg: 'rgba(24,37,50,0.9)', color: '#d7f2ff', cjk: true, size: dist > 250 ? 6 : 7 });
    });
  }

  // FPS counter in the bottom-left, who is where in the bottom-right
  drawStats(title) {
    const g = this.ctx, fingers = input.device === 'touch' && !title;
    g.save(); if (fingers) g.translate(0, -258); // the thumbs cover the bottom corners
    g.textBaseline = 'middle';
    const line = (text, x, y, color, align = 'left', size = 7) => {
      g.font = `bold ${size}px monospace`; g.textAlign = align; g.lineWidth = 2; g.strokeStyle = 'rgba(20,12,8,0.85)'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
    };
    if (settings.counter && !this.three) {
      const m = this.meter;
      line(`${m.fps || '--'} FPS  2D`, 6, 353, '#9be08a');
      if (!title && !fingers) line('V 3D view   H hide', 6, 343, 'rgba(255,244,200,0.7)', 'left', 6);
    } else if (settings.counter) {
      const m = this.meter, good = m.fps >= settings.limit - 3, ok = m.fps >= settings.limit * 0.8;
      line(`${m.fps || '--'} FPS  ${m.ms ? m.ms.toFixed(1) : '--'} ms  ${this.canvas.height}p`, 6, 353, good ? '#9be08a' : ok ? '#ffd98a' : '#ff8a7a');
      if (!title && !fingers) line(`G ${settings.quality.name}${settings.quality.shadows ? ' +shadows' : ''}  F limit ${settings.limit}  V 2D  H hide`, 6, 343, 'rgba(255,244,200,0.7)', 'left', 6);
      if (!title) line(`build ${BUILD}`, 6, 323, 'rgba(255,244,200,0.45)', 'left', 5.5);
      if (this.software) line('SOFTWARE RENDERING: the graphics chip is not being used', 6, 333, '#ff8a7a');
    }
    if (!title && Multiplayer.roomId) {
      const others = Presence.all();
      line(`${others.length + 1} in room`, 634, 353, '#d7f2ff', 'right', 6.5);
      others.slice(0, 7).forEach((p, i) => line(`${p.name}: ${AREA_NAMES[p.area]}`, 634, 344 - i * 8.5, '#d7f2ff', 'right', 6));
    }
    g.restore(); g.textAlign = 'center';
  }

  tag(x, y, lines, o = {}) {
    const g = this.ctx, size = o.size || 7;
    g.font = `${o.bold ? 'bold ' : ''}${size}px ${o.cjk ? CJK : 'monospace'}`;
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 7, h = lines.length * (size + 2) + 3;
    g.fillStyle = o.bg || 'rgba(42,26,16,0.86)'; g.fillRect(x - w / 2, y - h, w, h);
    g.fillStyle = o.color || '#fff4c8'; lines.forEach((l, i) => g.fillText(l, x, y - h + 2.5 + (i + 0.5) * (size + 2)));
  }

  // labels, crosshair and prompt, in the HUD's 640x360 space
  drawOverlay(S, view, title) {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.overlay.width, this.overlay.height);
    g.setTransform(this.overlay.width / 640, 0, 0, this.overlay.height / 360, 0, 0);
    if (title) { this.drawStats(true); return; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    view.labels(this, S);
    this.drawStats(false);
    if (!this.playing) return;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(320, 180, 2.4, 0, 7); g.fill();
    g.fillStyle = this.target ? '#ffd98a' : 'rgba(255,244,200,0.85)'; g.beginPath(); g.arc(320, 180, this.target ? 1.8 : 1.3, 0, 7); g.fill();
    if (this.target) this.tag(320, 207, [`[${S.controls.usingPad ? 'A' : S.controls.usingTouch ? 'ACT' : 'E'}] ${this.target.label}`], { size: 9 });
    if (!this.locked && !S.controls.usingPad && !S.controls.usingTouch) this.tag(320, 324, ['Click to look around with the mouse  (Esc releases it)'], { size: 8 });
  }
}

export const View3D = new View3DClass();
