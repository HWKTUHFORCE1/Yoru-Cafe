import Phaser from 'phaser';
import { Save } from '../core/SaveManager.js';
import { Multiplayer } from '../core/Multiplayer.js';

export default class Pet extends Phaser.GameObjects.Sprite {
  constructor(scene, entry, x, y, isBlocked) {
    super(scene, x, y, `${entry.kind}3`); scene.add.existing(this); this.setOrigin(0.5, 1);
    this.e = entry; this.k = entry.kind; this.isBlocked = isBlocked; this.mode = 'sleep'; this.t = Phaser.Math.Between(3000, 9000); this.target = null; this.step = 0;
    this.hungerBar = scene.add.graphics().setDepth(9400);
    this.icon = scene.add.text(0, 0, '!', { fontFamily: 'monospace', fontSize: '9px', color: '#ff6a5a', stroke: '#24150f', strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(9400).setVisible(false);
  }
  setMode(m, t) { this.mode = m; this.t = t; if (m === 'sit') this.setTexture(`${this.k}2`); if (m === 'sleep') this.setTexture(`${this.k}3`); }
  heart() {
    this.heartT = 1; // read by the 3D view
    const h = this.scene.add.image(this.x, this.y - 16, 'heart').setDepth(9500);
    this.scene.tweens.add({ targets: h, y: h.y - 14, alpha: 0, duration: 1000, onComplete: () => h.destroy() });
  }
  pet() { this.setMode('sit', 3500); this.heart(); this.e.hunger = Math.max(0, this.e.hunger - 0.05); }
  treat() { this.e.hunger = 0; this.setMode('sit', 4000); this.heart(); }
  get hungry() { return this.e.hunger > 0.55; }
  update(time, dt, bowl) {
    this.e.hunger = Math.min(1, this.e.hunger + dt / 1000 / 220); this.t -= dt;
    if (this.mode === 'walk' && this.target) {
      const d = Phaser.Math.Distance.Between(this.x, this.y, this.target.x, this.target.y);
      if (d < 2) {
        if (this.target.eat && Save.data.bowl > 0) {
          // in a room everyone sees their own copy of the pets, so only the host's empty the shared bowl
          if (!Multiplayer.roomId || Multiplayer.isHost) Save.data.bowl--; this.e.hunger = 0; this.heart(); this.setMode('sit', 3500); } else this.setMode(Math.random() < 0.5 ? 'sit' : 'sleep', Phaser.Math.Between(6000, 14000));
        this.target = null;
      } else {
        const a = Math.atan2(this.target.y - this.y, this.target.x - this.x);
        this.x += Math.cos(a) * 26 * dt / 1000; this.y += Math.sin(a) * 26 * dt / 1000; this.setFlipX(Math.cos(a) < 0);
        this.step += dt; this.setTexture(`${this.k}${Math.floor(this.step / 180) % 2}`);
      }
    } else if (this.t <= 0) {
      if (this.hungry && Save.data.bowl > 0) { this.target = { x: bowl.x + 16, y: bowl.y, eat: true }; this.mode = 'walk'; }
      else {
        for (let i = 0; i < 12; i++) { const p = { x: Phaser.Math.Between(40, 600), y: Phaser.Math.Between(330, 352) }; if (!this.isBlocked(p.x, p.y)) { this.target = p; this.mode = 'walk'; break; } }
        this.t = 1500;
      }
    }
    this.setDepth(this.y);
    this.icon.setVisible(this.e.hunger > 0.7).setPosition(this.x, this.y - 15);
    this.hungerBar.clear(); if (this.e.hunger > 0.35) { const w = 20, x = this.x - 10, y = this.y - 20; this.hungerBar.fillStyle(0x24150f, 0.9).fillRect(x, y, w, 3); this.hungerBar.fillStyle(this.e.hunger > 0.75 ? 0xe04a45 : 0xe0b040, 1).fillRect(x + 1, y + 1, Math.round((w - 2) * (1 - this.e.hunger)), 1); }
  }
  destroy(f) { if (this.icon) this.icon.destroy(); if (this.hungerBar) this.hungerBar.destroy(); super.destroy(f); }
}
