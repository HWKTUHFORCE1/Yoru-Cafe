import Phaser from 'phaser';
import Controls from '../core/Controls.js';
import { Save } from '../core/SaveManager.js';
import { DRINKS, BOBAS, PASTRIES, STEP_DEFS, SIZES, MILKS, SYRUPS, isUnlocked } from '../data/recipes.js';
import { SUPPLY } from '../data/supplies.js';
import { panel, txt, CJK } from '../ui/ui.js';
import { Multiplayer } from '../core/Multiplayer.js';
import { Preview3D } from '../view3d/Preview3D.js';

const yen = '\u00a5';
const hex = (s) => Phaser.Display.Color.HexStringToColor(s).color;

export default class CraftScene extends Phaser.Scene {
  constructor() { super('Craft'); }
  init(d) { this.mode = d.mode; }

  create() {
    this.ctrl = new Controls(this);
    this.recipes = (this.mode === 'pastry' ? PASTRIES : this.mode === 'boba' ? BOBAS : DRINKS).filter(isUnlocked);
    this.sel = 0; this.focus = 'list'; this.optRow = 0; this.opt = { size: 1, milk: 0, syrup: 0 }; this.phase = 'select';
    this.pointerDown = false; this.clicked = false; this.three = false;
    this.input.on('pointerdown', () => { this.pointerDown = true; this.clicked = true; });
    this.input.on('pointerup', () => { this.pointerDown = false; });
    this.add.rectangle(0, 0, 640, 360, 0x000000, 0.6).setOrigin(0).setInteractive();
    panel(this, 20, 14, 600, 332);
    this.layer = this.add.container(0, 0); this.g = this.add.graphics().setDepth(1);
    this.render();
  }

  get cur() { return this.recipes[this.sel]; }
  get hasOpts() { return this.mode !== 'pastry'; }
  rows() { return this.hasOpts ? ['size', 'milk', 'syrup', 'start'] : ['start']; }
  needs() {
    const r = this.cur, n = { ...r.uses };
    if (this.hasOpts) { if (MILKS[this.opt.milk].none) delete n.milk; if (this.opt.syrup > 0) n.syrup = (n.syrup || 0) + 1; }
    return n;
  }
  price() {
    const r = this.cur; let p = r.price;
    if (this.hasOpts) { p = p * SIZES[this.opt.size].m; if (r.milky && !MILKS[this.opt.milk].none) p += MILKS[this.opt.milk].x; p += SYRUPS[this.opt.syrup].x; }
    return Math.round(p);
  }
  canMake() { const st = Save.data.stock; return Object.entries(this.needs()).every(([k, v]) => (st[k] || 0) >= v); }
  actName() { return this.ctrl.usingPad ? 'A' : this.ctrl.usingTouch ? 'TAP' : 'E / Space / click'; }

  close() {
    if (this.lockHeld) Multiplayer.releaseCraft(this.mode);
    this.lockHeld = false;
    Preview3D.hide(this);
    this.scene.stop(); this.game.events.emit('modal-closed');
  }

  cycle(row, d) {
    const lens = { size: SIZES.length, milk: MILKS.length, syrup: SYRUPS.length };
    this.opt[row] = (this.opt[row] + d + lens[row]) % lens[row]; this.render();
  }

  render() {
    this.layer.removeAll(true); const add = (o) => { this.layer.add(o); return o; }; const T = (x, y, s, o) => add(txt(this, x, y, s, o));
    const title = this.mode === 'pastry' ? 'PASTRY PREP' : this.mode === 'boba' ? 'BOBA TEA STATION' : 'ESPRESSO BAR';
    T(36, 24, title, { size: 12, color: '#ffd98a' });
    add(this.add.text(600, 24, this.mode === 'pastry' ? 'お菓子' : this.mode === 'boba' ? 'タピオカ' : 'コーヒー', { fontFamily: CJK, fontSize: '12px', color: '#c9a060' }).setOrigin(1, 0));
    this.recipes.forEach((r, i) => {
      const y = 52 + i * 20, sel = i === this.sel, col = sel ? (this.focus === 'list' ? '#ffd98a' : '#e0b070') : '#f1e2c0';
      const t = T(36, y, (sel ? '> ' : '  ') + (r.short || r.name), { size: 9, color: col }); t.setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => { this.sel = i; this.focus = 'opts'; this.optRow = this.rows().length - 1; this.render(); });
      T(236, y, `${yen}${r.price}`, { size: 9, color: col, origin: 1, originY: 0 });
    });
    const r = this.cur, x0 = 266; let y = 52;
    T(x0, y, r.name, { size: 12, color: '#fff4c8' }); y += 20;
    T(x0, y, this.mode === 'pastry' ? `Recipe  (makes ${r.batch}, bakes ${r.bake}s)` : 'Recipe', { size: 8, color: '#a08060' }); y += 12;
    r.steps.forEach((k, i) => { T(x0, y, `${i + 1}. ${STEP_DEFS[k].label}`, { size: 8 }); y += 11; });
    y += 4; T(x0, y, 'Ingredients (need / have)', { size: 8, color: '#a08060' }); y += 12;
    const st = Save.data.stock;
    Object.entries(this.needs()).forEach(([k, v]) => { const have = st[k] || 0; T(x0, y, `${SUPPLY[k].name}: ${v} / ${have}`, { size: 8, color: have >= v ? '#9be08a' : '#ff8a7a' }); y += 11; });
    y = Math.max(y + 8, 214);
    if (this.hasOpts) {
      const lab = { size: `Size:  ${SIZES[this.opt.size].n}`, milk: `Milk:  ${MILKS[this.opt.milk].n}`, syrup: `Syrup: ${SYRUPS[this.opt.syrup].n}` };
      ['size', 'milk', 'syrup'].forEach((k, i) => {
        const sel = this.focus === 'opts' && this.optRow === i;
        const t = T(x0, y, `${sel ? '> ' : '  '}${lab[k]}  <>`, { size: 9, color: sel ? '#ffd98a' : '#f1e2c0' }); t.setInteractive({ useHandCursor: true }); t.on('pointerdown', () => this.cycle(k, 1)); y += 16;
      });
    }
    const si = this.rows().length - 1, ssel = this.focus === 'opts' && this.optRow === si, ok = this.canMake();
    const b = T(x0, y + 6, `${ssel ? '> ' : '  '}START  (${yen}${this.price()})`, { size: 12, color: !ok ? '#7a6a58' : ssel ? '#ffd98a' : '#f1e2c0' }); b.setInteractive({ useHandCursor: true }); b.on('pointerdown', () => this.begin());
    if (!ok) T(x0, y + 24, 'Missing ingredients! Visit the General Store in town to order a shipment.', { size: 7, color: '#ff8a7a' });
    T(320, 330, this.ctrl.usingPad ? 'D-pad: choose / change    [A] confirm    [B] back' : this.ctrl.usingTouch ? 'Tap a recipe, tap an option to change it, then tap START' : 'Up/Down: choose   Left/Right: change   [E] confirm   [Q] back', { size: 7, color: '#a08060', origin: 0.5, originY: 0 });
  }

  async begin() {
    if (this.lockPending || this.phase === 'play') return;
    if (!this.canMake()) { this.game.events.emit('toast', 'You are missing ingredients.'); return; }
    if (Multiplayer.roomId) {
      this.lockPending = true;
      try {
        await Multiplayer.acquireCraft(this.mode);
        this.lockHeld = true;
      } catch (err) {
        this.game.events.emit('toast', err.message || 'Another player is already making a drink.');
        this.lockPending = false;
        return;
      }
      this.lockPending = false;
    }
    if (!this.scene.isActive()) {
      if (this.lockHeld) Multiplayer.releaseCraft(this.mode);
      this.lockHeld = false;
      return;
    }
    this.phase = 'play'; this.idx = 0; this.scores = []; this.layer.removeAll(true); this.g.clear();
    const add = (o) => { this.layer.add(o); return o; };
    this.tTitle = add(txt(this, 36, 26, '', { size: 12, color: '#ffd98a' })); this.tHint = add(txt(this, 36, 50, '', { size: 9 }));
    this.tName = add(txt(this, 36, 330, '', { size: 8, color: '#a08060' })); this.tFb = add(txt(this, 240, 150, '', { size: 18, color: '#fff4c8', origin: 0.5 }));
    this.tRes = add(txt(this, 320, 100, '', { size: 12, color: '#fff4c8', origin: 0.5, align: 'center' }));
    this.cup = add(this.add.image(520, 260, 'cup_icon').setScale(7).setOrigin(0.5, 1).setDepth(2));
    this.tName.setText(`Making: ${this.cur.name}`);
    // the drink or pastries take shape in 3D; the flat cup remains only without WebGL2
    const rect = { x: 462, y: 150, w: 124, h: 118 }, fill = () => this.fillLevel();
    this.three = this.mode === 'pastry'
      ? Preview3D.show(this, rect, Preview3D.pastries(this.cur.color, fill), { aim: 3, height: 32 })
      : Preview3D.show(this, rect, Preview3D.drink(this.cur, this.mode === 'boba', fill), { aim: 9 });
    this.cup.setVisible(!this.three);
    this.beginStep();
  }

  beginStep() {
    const k = this.cur.steps[this.idx], d = STEP_DEFS[k], a = this.actName(), up = Save.data.upgrades;
    this.st = { k, type: d.type, t: 0, v: 0, started: false, fb: 0, pos: 0, dir: 1, zone: Phaser.Math.FloatBetween(0.3, 0.7), zw: up.includes('pro_machine') ? 0.24 : 0.16, sp: 0.85 + this.idx * 0.15 };
    this.tTitle.setText(`Step ${this.idx + 1} of ${this.cur.steps.length}: ${d.label}`);
    this.tHint.setText(d.type === 'mash' ? `Mash [${a}] as fast as you can!` : d.type === 'timing' ? `Press [${a}] when the marker is in the green zone` : `Hold [${a}], then let go in the green zone`);
    this.tFb.setText('');
  }

  finishStep(score) {
    this.scores.push(score); this.st.fb = 0.8; this.st.score = score;
    this.tFb.setText(score >= 0.85 ? 'Perfect!' : score >= 0.6 ? 'Good!' : score >= 0.4 ? 'Okay' : 'Oops...');
  }

  stepUpdate(s, actP, actD) {
    const st = this.st;
    if (st.fb > 0) { st.fb -= s; if (st.fb <= 0) { this.idx++; if (this.idx >= this.cur.steps.length) this.finishAll(); else this.beginStep(); } return; }
    st.t += s;
    if (st.type === 'mash') {
      if (actP) st.v = Math.min(1, st.v + (Save.data.upgrades.includes('grinder') ? 0.11 : 0.085)); st.v = Math.max(0, st.v - 0.1 * s);
      if (st.v >= 1) this.finishStep(Math.max(0.55, 1 - Math.max(0, st.t - 2.5) / 6)); else if (st.t > 7) this.finishStep(st.v >= 0.9 ? 0.85 : 0.3);
    } else if (st.type === 'timing') {
      st.pos += st.dir * st.sp * s; if (st.pos > 1) { st.pos = 1; st.dir = -1; } if (st.pos < 0) { st.pos = 0; st.dir = 1; }
      if (actP) { const d = Math.abs(st.pos - st.zone), h = st.zw / 2; this.finishStep(d <= h ? 1 - (d / h) * 0.25 : Math.max(0.15, 0.7 - (d - h) * 2.2)); }
    } else {
      if (!st.started) { if (actP) st.started = true; } else if (actD) { st.v += s * 0.45; if (st.v >= 1) { st.v = 1; this.finishStep(1); } } else { const d = Math.abs(st.v - 0.78); this.finishStep(d <= 0.07 ? 1 - (d / 0.07) * 0.25 : Math.max(0.15, 0.7 - (d - 0.07) * 2.2)); }
    }
  }

  finishAll() {
    const avg = this.scores.reduce((a, b) => a + b, 0) / this.scores.length, stars = avg >= 0.8 ? 3 : avg >= 0.5 ? 2 : 1, r = this.cur;
    this.phase = 'done'; this.tTitle.setText('All done!'); this.tHint.setText(''); this.tFb.setText('');
    if (this.mode === 'pastry') this.item = { type: 'tray', id: r.id, name: r.name, qty: r.batch, stars, baked: false, bake: r.bake, price: r.price, ingredients: this.needs() };
    else this.item = { type: 'drink', id: r.id, name: `${r.short || r.name} (${SIZES[this.opt.size].n[0]})`, stars, price: this.price(), ingredients: this.needs() };
    this.tRes.setText(`${r.name}\n${'*'.repeat(stars)}${'-'.repeat(3 - stars)}\n\n${this.mode === 'pastry' ? 'Take the tray to the oven.' : 'Take it to your customer.'}\nPress [${this.actName()}]`);
  }

  confirmDone() {
    const st = Save.data.stock; Object.entries(this.needs()).forEach(([k, v]) => { st[k] = Math.max(0, (st[k] || 0) - v); }); Save.write();
    this.game.events.emit('craft-done', this.item); this.close();
  }

  drawPlay() {
    const g = this.g, st = this.st; g.clear(); if (this.phase !== 'play') { this.drawCup(); return; }
    const bx = 60, by = 220, bw = 380, bh = 22;
    g.fillStyle(0x24150f, 1).fillRect(bx - 3, by - 3, bw + 6, bh + 6).fillStyle(0x5a3a22, 1).fillRect(bx, by, bw, bh);
    if (st.type === 'timing') {
      g.fillStyle(0x78b45b, 1).fillRect(Math.round(bx + (st.zone - st.zw / 2) * bw), by, Math.round(st.zw * bw), bh);
      g.fillStyle(0x24150f, 1).fillRect(Math.round(bx + st.pos * bw) - 3, by - 6, 6, bh + 12).fillStyle(0xffd98a, 1).fillRect(Math.round(bx + st.pos * bw) - 2, by - 5, 4, bh + 10);
    } else {
      if (st.type === 'hold') g.fillStyle(0x78b45b, 1).fillRect(Math.round(bx + 0.71 * bw), by, Math.round(0.14 * bw), bh);
      g.fillStyle(0xe0a040, 1).fillRect(bx, by + 4, Math.round(bw * st.v), bh - 8);
      if (st.type === 'mash') { const f = Math.max(0, 1 - st.t / 7); g.fillStyle(0x24150f, 1).fillRect(bx - 1, by + 34, bw + 2, 8).fillStyle(0x7ab0c8, 1).fillRect(bx, by + 35, Math.round(bw * f), 6); }
    }
    this.drawCup();
  }
  fillLevel() {
    if (this.phase === 'done') return 1;
    if (this.phase !== 'play') return 0;
    const st = this.st; return (this.idx + (st.fb > 0 ? 1 : (st.type === 'timing' ? 0 : st.v) * 0.9)) / this.cur.steps.length;
  }
  drawCup() {
    if (this.three) return;
    const g = this.g, p = this.fillLevel();
    const col = hex(this.cur.color), left = 520 - 42 + 14, bottom = 260 - 7, h = Math.round(63 * Phaser.Math.Clamp(p, 0, 1));
    if (h > 0) { g.fillStyle(col, 1).fillRect(left, bottom - h, 56, h); g.fillStyle(0xffffff, 0.2).fillRect(left, bottom - h, 56, 3); }
    if (this.mode === 'boba' && h > 8) for (let i = 0; i < 16; i++) g.fillStyle(0x2a160e, 1).fillCircle(left + 6 + (i % 8) * 6.4 + (i > 7 ? 3 : 0), bottom - 5 - (i > 7 ? 6 : 0), 3);
  }

  update(time, dt) {
    const c = this.ctrl; c.update(); const s = dt / 1000;
    const actP = c.pressed('act') || this.clicked, actD = c.down('act') || this.pointerDown;
    if (this.phase === 'select') {
      this.g.clear();
      if (this.focus === 'list') {
        const n = this.recipes.length;
        if (c.pressed('down')) { this.sel = (this.sel + 1) % n; this.render(); } if (c.pressed('up')) { this.sel = (this.sel + n - 1) % n; this.render(); }
        if (c.pressed('act')) { this.focus = 'opts'; this.optRow = this.rows().length - 1; this.render(); }
        if (c.pressed('back') || c.pressed('menu')) this.close();
      } else {
        const rows = this.rows(), n = rows.length;
        if (c.pressed('down')) { this.optRow = (this.optRow + 1) % n; this.render(); } if (c.pressed('up')) { this.optRow = (this.optRow + n - 1) % n; this.render(); }
        const row = rows[this.optRow];
        if (row !== 'start') { if (c.pressed('right') || c.pressed('act')) this.cycle(row, 1); if (c.pressed('left')) this.cycle(row, -1); }
        else if (c.pressed('act')) this.begin(); else if (c.pressed('left') || c.pressed('right')) { this.focus = 'list'; this.render(); }
        if (c.pressed('back') || c.pressed('menu')) { this.focus = 'list'; this.render(); }
      }
    } else if (this.phase === 'play') {
      this.stepUpdate(s, actP, actD); this.drawPlay();
      if (c.pressed('back') || c.pressed('menu')) { this.game.events.emit('toast', 'Cancelled. Nothing was used.'); this.close(); }
    } else if (this.phase === 'done') {
      this.drawPlay(); if (c.pressed('act') || this.clicked) this.confirmDone();
    }
    this.clicked = false;
  }
}
