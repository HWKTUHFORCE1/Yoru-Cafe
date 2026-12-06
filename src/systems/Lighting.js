import Phaser from 'phaser';

export default class Lighting {
  constructor(scene, w, h) {
    this.scene = scene; this.glows = [];
    this.overlay = scene.add.rectangle(0, 0, w, h, 0x9a90c0).setOrigin(0).setDepth(9000).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }
  addGlow(x, y, scale = 1, strength = 1) {
    const g = this.scene.add.image(x, y, 'glow').setDepth(9001).setBlendMode(Phaser.BlendModes.ADD).setScale(scale);
    g.base = strength; g.seed = Math.random() * 10; this.glows.push(g); return g;
  }
  setSeason(season) {
    const spring = season === 'spring';
    this.overlay.setFillStyle(spring ? 0x9a92c4 : 0xa89a9c);
    this.glows.forEach((g) => g.setTint(spring ? 0xffc878 : 0xffa030));
  }
  update(time) { this.glows.forEach((g) => g.setAlpha((0.55 + Math.sin(time / 380 + g.seed) * 0.05 + Math.sin(time / 97 + g.seed * 3) * 0.02) * g.base)); }
}
