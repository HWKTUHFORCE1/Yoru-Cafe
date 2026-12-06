import Phaser from 'phaser';
import Controls from '../core/Controls.js';
import { panel, txt, CJK } from '../ui/ui.js';

export default class ListScene extends Phaser.Scene {
  constructor() { super('List'); }
  init(d) { this.d = d; }
  create() {
    this.openedAt = performance.now(); this.ctrl = new Controls(this); this.idx = this.d.rows.findIndex((r) => r.fn && !r.disabled); if (this.idx < 0) this.idx = 0;
    this.add.rectangle(0, 0, 640, 360, 0x000000, 0.6).setOrigin(0).setInteractive();
    panel(this, 130, 24, 380, 312);
    txt(this, 148, 36, this.d.title, { size: 12, color: '#ffd98a' });
    this.add.text(492, 36, '店', { fontFamily: CJK, fontSize: '12px', color: '#c9a060' }).setOrigin(1, 0);
    this.rowObjs = [];
    this.d.rows.forEach((r, i) => {
      const y = 64 + i * 17;
      const a = txt(this, 150, y, '', { size: 9 }); const b = txt(this, 490, y, r.right || '', { size: 9, origin: 1, originY: 0 });
      if (r.jp) this.add.text(300, y - 1, r.jp, { fontFamily: CJK, fontSize: '8px', color: '#c9a060' });
      a.setInteractive({ useHandCursor: !!r.fn }); a.on('pointerover', () => { this.idx = i; this.draw(); }); a.on('pointerdown', () => { if (performance.now() - this.openedAt < 300) return; this.idx = i; this.fire(); });
      this.rowObjs.push({ a, b, r });
    });
    this.foot = txt(this, 320, 322, '', { size: 8, color: '#a08060', origin: 0.5, originY: 0 });
    this.draw();
  }
  draw() {
    this.rowObjs.forEach(({ a, b, r }, i) => { const sel = i === this.idx; a.setText((sel && r.fn ? '> ' : '  ') + r.label); a.setColor(r.disabled ? '#7a6a58' : (sel && r.fn ? '#ffd98a' : (r.color || '#f1e2c0'))); b.setColor(r.disabled ? '#7a6a58' : (r.color || '#f1e2c0')); });
    this.foot.setText(this.ctrl.usingPad ? '[A] select      [B] close' : this.ctrl.usingTouch ? 'Tap a choice' : '[E / Enter] select      [Q / Esc] close');
  }
  fire() { const r = this.d.rows[this.idx]; if (!r || !r.fn || r.disabled) return; r.fn(); if (r.keep) { this.draw(); return; } this.close(); }
  close() { this.scene.stop(); if (this.d.onClose) this.d.onClose(); this.game.events.emit('modal-closed'); }
  update() {
    const c = this.ctrl; c.update(); const n = this.d.rows.length;
    if (c.pressed('down')) { this.idx = (this.idx + 1) % n; this.draw(); }
    if (c.pressed('up')) { this.idx = (this.idx + n - 1) % n; this.draw(); }
    if (c.pressed('act')) { const r = this.d.rows[this.idx]; if (r && r.fn) this.fire(); else this.close(); }
    if (c.pressed('back') || c.pressed('menu')) this.close();
  }
}
