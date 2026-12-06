import Phaser from 'phaser';
const rnd = Phaser.Math.FloatBetween;

export default class FullWeather {
  constructor(scene, w, h) { this.s = scene; this.w = w; this.h = h; this.parts = []; this.wind = 0; this.next = 7000; this.gust = 0; this.season = null; }
  clear() { this.parts.forEach((p) => p.img.destroy()); this.parts = []; }
  add(key, kind, o) { const img = this.s.add.image(rnd(0, this.w), rnd(0, this.h), key).setOrigin(0).setDepth(8000); this.parts.push({ img, kind, ph: rnd(0, 6.28), ...o }); }
  setSeason(s) {
    this.clear(); this.season = s;
    if (s === 'spring') { for (let i = 0; i < 160; i++) this.add('drop', 'rain', { vy: rnd(260, 340), vx: -30 }); for (let i = 0; i < 26; i++) this.add('petal', 'petal', { vy: rnd(14, 28), vx: rnd(-8, 8) }); }
    else { for (let i = 0; i < 90; i++) this.add('flake1', 'snow', { vy: rnd(14, 28), layer: 0.5 }); for (let i = 0; i < 70; i++) this.add('flake', 'snow', { vy: rnd(28, 50), layer: 1 }); }
  }
  update(dt) {
    const s = dt / 1000;
    if (this.season === 'winter') { this.next -= dt; if (this.next <= 0) { this.gust = 3000; this.next = Phaser.Math.Between(9000, 18000); } this.gust -= dt; this.wind += ((this.gust > 0 ? 110 : 8) - this.wind) * Math.min(1, s * 2); }
    this.parts.forEach((p) => {
      const im = p.img; p.ph += s * 2;
      if (p.kind === 'rain') { im.x += p.vx * s; im.y += p.vy * s; if (im.y > this.h) { im.y = -6; im.x = rnd(0, this.w + 40); } }
      else if (p.kind === 'petal') { im.x += (p.vx + Math.sin(p.ph) * 16) * s; im.y += p.vy * s; if (im.y > this.h) { im.y = -4; im.x = rnd(0, this.w); } if (im.x < -4) im.x = this.w; if (im.x > this.w) im.x = 0; }
      else { im.x += (this.wind * p.layer + Math.sin(p.ph) * 8) * s; im.y += p.vy * s; if (im.y > this.h) { im.y = -3; im.x = rnd(0, this.w); } if (im.x > this.w) im.x = 0; if (im.x < 0) im.x = this.w; }
    });
  }
}
