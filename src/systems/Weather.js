import Phaser from 'phaser';
const rnd = Phaser.Math.FloatBetween;

export default class Weather {
  constructor(scene, rects) {
    this.scene = scene; this.rects = rects; this.season = null; this.parts = []; this.wind = 0;
    this.nextGust = 6000; this.gustLeft = 0; this.snowT = 0; this.rippleT = 0;
    this.backs = rects.map((r) => scene.add.image(r.x, r.y, `${r.back}_spring`).setOrigin(0).setDepth(2));
    this.frames = rects.map((r) => scene.add.image(r.x - 4, r.y - 4, `${r.frame}_spring`).setOrigin(0).setDepth(3));
    this.sill = scene.add.graphics().setDepth(2.8);
  }
  clear() { this.parts.forEach((p) => p.img.destroy()); this.parts = []; this.sill.clear(); }
  add(rect, key, kind, extra = {}) {
    const img = this.scene.add.image(rnd(rect.x, rect.x + rect.w - 2), rnd(rect.y, rect.y + rect.h - 2), key).setOrigin(0).setDepth(extra.depth ?? 2.5);
    this.parts.push({ img, rect, kind, ph: rnd(0, 6.28), ...extra });
  }
  setSeason(season) {
    this.clear(); this.season = season; this.snowT = 0;
    this.rects.forEach((r, i) => { this.backs[i].setTexture(`${r.back}_${season}`); this.frames[i].setTexture(`${r.frame}_${season}`); });
    this.rects.forEach((r) => {
      const n = Math.max(8, Math.round(r.w * r.h / 110));
      if (season === 'spring') {
        for (let i = 0; i < n; i++) this.add(r, 'drop', 'rain', { vy: rnd(150, 230), vx: -18 });
        for (let i = 0; i < Math.round(n / 4); i++) this.add(r, 'petal', 'petal', { vy: rnd(10, 22), vx: rnd(-6, 6) });
        for (let i = 0; i < Math.round(n / 4); i++) this.add(r, 'streak', 'streak', { vy: rnd(6, 16), depth: 3.1, pause: rnd(0, 2) });
      } else {
        for (let i = 0; i < n; i++) this.add(r, 'flake1', 'snow', { vy: rnd(10, 22), layer: 0.5 });
        for (let i = 0; i < Math.round(n * 0.75); i++) this.add(r, 'flake', 'snow', { vy: rnd(20, 38), layer: 1 });
      }
    });
  }
  update(dt) {
    const s = dt / 1000;
    if (this.season === 'winter') {
      this.nextGust -= dt;
      if (this.nextGust <= 0) { this.gustLeft = 3000; this.nextGust = Phaser.Math.Between(9000, 18000); }
      this.gustLeft -= dt;
      this.wind += ((this.gustLeft > 0 ? 95 : 6) - this.wind) * Math.min(1, s * 2);
      this.snowT += dt;
      const h = Math.min(7, 1 + Math.floor(this.snowT / 20000));
      this.sill.clear();
      this.rects.forEach((r) => { this.sill.fillStyle(0xf4f8ff, 1); this.sill.fillRect(r.x, r.y + r.h - h, r.w, h); this.sill.fillStyle(0xcfdcf2, 1); this.sill.fillRect(r.x, r.y + r.h - h, r.w, 1); });
    } else {
      this.rippleT += dt;
      if (this.rippleT > 140) {
        this.rippleT = 0; const r = Phaser.Utils.Array.GetRandom(this.rects);
        const rp = this.scene.add.image(r.x + Phaser.Math.Between(2, r.w - 8), r.y + r.h - Phaser.Math.Between(2, 6), 'ripple').setOrigin(0).setDepth(2.6);
        this.scene.tweens.add({ targets: rp, alpha: 0, scaleX: 1.5, duration: 600, onComplete: () => rp.destroy() });
      }
    }
    this.parts.forEach((p) => {
      const r = p.rect, im = p.img; p.ph += s * 2;
      switch (p.kind) {
        case 'rain': im.x += p.vx * s; im.y += p.vy * s; if (im.y > r.y + r.h - 6) { im.y = r.y; im.x = rnd(r.x + 2, r.x + r.w); } if (im.x < r.x) im.x = r.x + r.w - 1; break;
        case 'petal': im.x += (p.vx + Math.sin(p.ph) * 14) * s; im.y += p.vy * s; if (im.y > r.y + r.h - 8) { im.y = r.y; im.x = rnd(r.x, r.x + r.w - 3); } if (im.x < r.x) im.x = r.x + r.w - 3; if (im.x > r.x + r.w - 3) im.x = r.x; break;
        case 'streak':
          if (p.pause > 0) p.pause -= s; else { im.y += p.vy * s; if (Math.random() < s * 0.6) p.pause = rnd(0.3, 1.5); }
          if (im.y > r.y + r.h - 5) { im.y = r.y; im.x = rnd(r.x + 1, r.x + r.w - 1); } break;
        case 'snow':
          im.x += (this.wind * p.layer + Math.sin(p.ph) * 6) * s; im.y += p.vy * s;
          if (im.y > r.y + r.h - 6) { im.y = r.y; im.x = rnd(r.x, r.x + r.w - 2); }
          if (im.x > r.x + r.w - 2) im.x = r.x; if (im.x < r.x) im.x = r.x + r.w - 2; break;
        default: break;
      }
    });
  }
}
