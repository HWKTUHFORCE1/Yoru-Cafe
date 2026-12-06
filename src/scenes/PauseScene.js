import Phaser from 'phaser';
import Controls from '../core/Controls.js';
import { Audio } from '../core/Audio.js';
import { Save } from '../core/SaveManager.js';
import { settings } from '../view3d/performance.js';
import { View3D } from '../view3d/View3D.js';
import { input, MODE_NAMES } from '../core/Input.js';
import { readPad } from '../core/Pad.js';
import { touchSize } from '../ui/touch.js';
import { Multiplayer } from '../core/Multiplayer.js';
import { RoomSync } from '../core/RoomSync.js';
import { Menu, panel, txt, CJK } from '../ui/ui.js';

export default class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }
  create() {
    this.from = (this.scene.settings.data && this.scene.settings.data.from) || 'Cafe'; this.scene.pause(this.from); this.ctrl = new Controls(this); this.view = 'main'; this.layer = this.add.container(0, 0); this.g = this.add.graphics();
    this.add.rectangle(0, 0, 640, 360, 0x000000, 0.6).setOrigin(0).setInteractive().setDepth(-1);
    panel(this, 130, 30, 380, 300);
    this.add.text(490, 40, '休憩', { fontFamily: CJK, fontSize: '14px', color: '#c9a060' }).setOrigin(1, 0);
    this.showMain();
  }
  clear() { if (this.menu) { this.mainIdx = this.menu.idx; this.menu.destroy(); this.menu = null; } this.layer.removeAll(true); this.g.clear(); }
  resume() { Save.write(); this.scene.resume(this.from); this.scene.stop(); }
  showMain() {
    this.clear(); this.view = 'main';
    this.layer.add(txt(this, 320, 48, 'PAUSED', { size: 16, color: '#ffd98a', origin: 0.5, originY: 0 }));
    const at = this.mainIdx || 0;
    this.menu = new Menu(this, this.ctrl, 320, 88, [
      { label: 'Resume', jp: '再開', fn: () => this.resume() },
      { label: 'Audio', jp: '音', fn: () => this.showAudio() },
      { label: `View: ${View3D.ready && View3D.three ? '3D' : '2D'}`, jp: '視点', disabled: !View3D.ready, fn: () => { View3D.toggleMode(); this.showMain(); } },
      { label: 'Graphics', jp: '画質', fn: () => this.showGraphics() },
      { label: 'How to play', jp: '遊び方', fn: () => this.showHelp() },
      { label: 'Controls', jp: '操作', fn: () => this.showInputs() },
      { label: 'Save and quit to title', fn: () => { RoomSync.flush(); Save.write(); Multiplayer.leave(); ['UI', 'Cafe', 'Town', 'City', 'Bamboo', 'Ride'].forEach((k) => this.scene.stop(k)); this.scene.start('Title'); } }
    ], { center: true, size: 13, gap: 29 });
    this.menu.idx = at; this.menu.draw();
  }
  showHelp() {
    this.clear(); this.view = 'help'; const L = [
      'HOW TO PLAY', '1. Visit the General Store in town to order café supplies.', '2. Orders are shipped to your café. Pick up the delivery box near the entrance and carry it to STORAGE.',
      '3. Customers wait about 2 minutes. Read their order bubble.', '4. Make drinks at ESPRESSO or BOBA TEA. Bake pastries: PREP TABLE, OVEN, PASTRY CASE.',
      '5. Look at a waiting customer to serve them, even across the counter.', '6. The door leads to the rural town: order café supplies at the General Store, and visit the Pet Shop and Farm Stand.',
      '7. The train goes to the Big City: recipes, upgrades, rare pets.', '8. Fill the pet bowl so pets stay happy. Happy pets mean bigger tips.', '', 'The GOAL hint above the play area always tells you what to do next.'];
    L.forEach((s, i) => this.layer.add(txt(this, 146, 52 + i * 19, s, { size: 8, color: i === 0 ? '#ffd98a' : '#f1e2c0', wrap: 340 })));
    this.layer.add(txt(this, 320, 312, '[Q / B] back', { size: 8, color: '#a08060', origin: 0.5, originY: 0 }));
  }
  showControls() {
    this.clear(); this.view = 'controls'; const L = [
      'KEYBOARD + MOUSE', 'WASD or ↑ ↓ move      Mouse or ← → look      [ ] look speed', 'E / Space / Enter / click: interact      Q: put down / back', '1–5: item slot      Esc / P: pause      T: chat', 'V: 2D/3D      G: graphics      F: 30/60 FPS      H: FPS counter', '',
      'CONTROLLER', 'Left stick / D-pad: move      Right stick: look', 'A: interact, confirm, mash      B: put down / back', 'LB / RB: switch item slot      START: pause menu', 'X: chat (online)', '',
      'TOUCHSCREEN', 'Left stick: move      Drag the picture: look', 'ACT: interact      DROP: put down      MENU: pause', 'Slots along the bottom switch items. In menus: arrows, OK, BACK.'
    ];
    L.forEach((s, i) => this.layer.add(txt(this, 148, 44 + i * 16, s, { size: 7.5, color: /^[A-Z +]+$/.test(s) && s ? '#ffd98a' : '#f1e2c0' })));
    this.layer.add(txt(this, 320, 312, '[Q / B] back', { size: 8, color: '#a08060', origin: 0.5, originY: 0 }));
  }
  // a column of settings; each row changes when chosen
  showRows(view, title, rows, notes = []) {
    this.clear(); if (this.view !== view) this.gidx = 0; this.view = view; this.gidx = Math.min(this.gidx || 0, rows.length - 1); this.grows = rows;
    this.layer.add(txt(this, 148, 40, title, { size: 12, color: '#ffd98a' }));
    rows.forEach((r, i) => {
      const sel = i === this.gidx, t = txt(this, 148, 66 + i * 21, (sel ? '> ' : '  ') + r.l(), { size: 9, color: sel ? '#ffd98a' : '#f1e2c0' }); this.layer.add(t);
      t.setInteractive({ useHandCursor: true }); t.on('pointerdown', () => { this.gidx = i; this.pickRow(); });
    });
    notes.forEach((line, i) => this.layer.add(txt(this, 148, 72 + rows.length * 21 + i * 13, line, { size: 7, color: '#9be08a' })));
    this.layer.add(txt(this, 320, 312, '[E / A] change    [Q / B] back', { size: 8, color: '#a08060', origin: 0.5, originY: 0 }));
  }
  // the view is switched before redrawing, so the redraw keeps the cursor where it is
  pickRow(d = 1) { const view = this.view; this.grows[this.gidx].act(d); if (this.view === view) this[view === 'graphics' ? 'showGraphics' : 'showInputs'](); }
  showGraphics() {
    this.showRows('graphics', 'GRAPHICS', [
      { l: () => `Quality: ${settings.quality.name}`, act: (d) => settings.nextPreset(d) },
      { l: () => `Frame rate limit: ${settings.limit} FPS`, act: () => settings.nextLimit() },
      { l: () => `FPS counter: ${settings.counter ? 'ON' : 'off'}`, act: () => settings.toggleCounter() },
      { l: () => 'Back', act: () => this.showMain() }
    ], ['Anime: Genshin-like look with shadows (default). High: sharper, with shadows.', 'Smooth: no shadows, lighter. Battery saver: fewer lights and effects.', 'The 3D resolution adjusts itself to hold the frame rate;', 'menus and text stay sharp. Choose 30 FPS for a steadier, cooler game.']);
  }
  showInputs() {
    this.showRows('inputs', 'CONTROLS', [
      { l: () => `Input mode: ${MODE_NAMES[input.choice]}${input.choice === 'auto' ? ` (now ${MODE_NAMES[input.last].toLowerCase()})` : ''}`, act: (d) => input.nextMode(d) },
      { l: () => `Right stick look speed: ${input.padSpeed.toFixed(1)}`, act: (d) => input.changePadSpeed(d) },
      { l: () => `Right stick up / down: ${input.invertY ? 'inverted' : 'normal'}`, act: () => input.toggleInvert() },
      { l: () => `Mouse and touch look speed: ${View3D.sens.toFixed(1)}`, act: (d) => View3D.changeSensitivity(View3D.sens + d * 0.2 > 3 ? -2.6 : View3D.sens + d * 0.2 < 0.3 ? 2.6 : d * 0.2) },
      { l: () => `Touch button size: ${touchSize.name}`, act: () => touchSize.next() },
      { l: () => 'Button list', act: () => this.showControls() },
      { l: () => 'Back', act: () => this.showMain() }
    ]);
    this.padInfo = txt(this, 148, 224, '', { size: 7, color: '#9be08a', wrap: 344 }); this.layer.add(this.padInfo); this.showPadInfo();
  }
  // a live readout, to check what the game receives from a controller
  pickNothing() { if (this.view === 'graphics') this.showGraphics(); else this.showInputs(); }
  showPadInfo() {
    const p = readPad(), f = (v) => v.toFixed(2);
    this.padInfo.setText(p ? `Controller: ${p.id.slice(0, 54)}\nLayout: ${p.layout}\nLeft stick ${f(p.lx)}, ${f(p.ly)}     Right stick ${f(p.rx)}, ${f(p.ry)}\nRaw axes: ${p.axes.map(f).join('  ')}`
      : 'No controller detected. Connect one, then press any button on it.');
  }
  rowsAudio() {
    const A = Audio.cfg;
    return [
      { l: () => `Music: ${A.lofi.play ? 'Playing' : 'Paused'}`, act: () => Audio.togglePlay() },
      { l: () => `Source: ${Audio.sourceLabel()}`, act: () => Audio.cycleSource() },
      { l: () => 'Next track', act: () => Audio.nextTrack() },
      { l: () => 'Rescan music folder', act: async () => { const n = await Audio.rescan(); this.game.events.emit('toast', n ? `Found ${n} track(s) in the music folder.` : 'No music files found. Using the lo-fi generator.'); this.showAudio(); } },
      { l: () => 'Music volume', slider: 'lofi' },
      { l: () => `Music mute: ${A.lofi.mute ? 'ON' : 'off'}`, act: () => Audio.toggleMute('lofi') },
      { l: () => 'Weather sounds volume', slider: 'amb' },
      { l: () => `Weather mute: ${A.amb.mute ? 'ON' : 'off'}`, act: () => Audio.toggleMute('amb') },
      { l: () => 'Back', act: () => this.showMain() }
    ];
  }
  showAudio() {
    this.clear(); this.view = 'audio'; if (this.aidx === undefined) this.aidx = 0; this.arows = this.rowsAudio();
    this.layer.add(txt(this, 148, 40, 'AUDIO', { size: 12, color: '#ffd98a' }));
    this.layer.add(txt(this, 148, 58, `Now playing: ${Audio.nowPlaying()}`, { size: 7, color: '#9be08a' }));
    this.arows.forEach((r, i) => {
      const y = 78 + i * 24, sel = i === this.aidx;
      const t = txt(this, 148, y, (sel ? '> ' : '  ') + r.l(), { size: 9, color: sel ? '#ffd98a' : '#f1e2c0' }); this.layer.add(t);
      t.setInteractive({ useHandCursor: true }); t.on('pointerdown', () => { this.aidx = i; if (r.act) { r.act(); if (this.view === 'audio') this.showAudio(); } });
      if (r.slider) {
        const v = Audio.cfg[r.slider].vol, x = 340, w = 140;
        this.g.fillStyle(0x24150f, 1).fillRect(x - 2, y, w + 4, 10).fillStyle(0x5a3a22, 1).fillRect(x, y + 2, w, 6).fillStyle(0xe0a040, 1).fillRect(x, y + 2, Math.round(w * v), 6);
        this.layer.add(txt(this, x + w + 8, y, `${Math.round(v * 100)}%`, { size: 8 }));
        const z = this.add.zone(x - 2 + (w + 4) / 2, y - 2 + 7, w + 4, 14).setInteractive({ useHandCursor: true }); this.layer.add(z);
        const set = (p) => { Audio.setVol(r.slider, Phaser.Math.Clamp((p.x - x) / w, 0, 1)); this.showAudio(); };
        z.on('pointerdown', (p) => { this.aidx = i; set(p); });
      }
    });
    this.layer.add(txt(this, 320, 312, this.ctrl.usingPad ? 'D-pad: select / volume    [A] toggle    [B] back' : this.ctrl.usingTouch ? 'Tap a row, tap a bar to set volume' : 'Up/Down: select   Left/Right: volume   [E] toggle   [Q] back', { size: 7, color: '#a08060', origin: 0.5, originY: 0 }));
  }
  update() {
    const c = this.ctrl; c.update();
    if (this.view === 'main') { this.menu.update(); if (c.pressed('menu') || c.pressed('back')) this.resume(); return; }
    if (c.pressed('back') || c.pressed('menu')) { if (this.view === 'controls') this.showInputs(); else this.showMain(); return; }
    if (this.view === 'graphics' || this.view === 'inputs') {
      const n = this.grows.length;
      if (c.pressed('down')) { this.gidx = (this.gidx + 1) % n; this.pickNothing(); }
      if (c.pressed('up')) { this.gidx = (this.gidx + n - 1) % n; this.pickNothing(); }
      if (c.pressed('act')) this.pickRow();
      else if (this.gidx < n - (this.view === 'inputs' ? 2 : 1) && (c.pressed('left') || c.pressed('right'))) this.pickRow(c.pressed('left') ? -1 : 1);
      if (this.view === 'inputs') this.showPadInfo();
      return;
    }
    if (this.view === 'audio') {
      const n = this.arows.length;
      if (c.pressed('down')) { this.aidx = (this.aidx + 1) % n; this.showAudio(); }
      if (c.pressed('up')) { this.aidx = (this.aidx + n - 1) % n; this.showAudio(); }
      const r = this.arows[this.aidx];
      if (r.slider) { const d = c.pressed('right') ? 0.05 : c.pressed('left') ? -0.05 : 0; if (d) { Audio.setVol(r.slider, Audio.cfg[r.slider].vol + d); this.showAudio(); } }
      else if (c.pressed('act') && r.act) { r.act(); if (this.view === 'audio') this.showAudio(); }
    }
  }
}
