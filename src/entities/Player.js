import Phaser from 'phaser';

export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'player', 'down_0');
    scene.add.existing(this); scene.physics.add.existing(this);
    this.setOrigin(0.5, 1); this.body.setSize(8, 6); this.body.setOffset(4, 18); this.setCollideWorldBounds(true);
    this.dir = 'down'; this.speed = 96; this.slow = false; this.momentum = new Phaser.Math.Vector2(0, 0); this.accel = 620; this.drag = 760;
  }
  update(ctrl, locked) {
    let { x, y } = ctrl.move; if (locked) { x = 0; y = 0; this.momentum.set(0, 0); }
    const v = new Phaser.Math.Vector2(x, y); if (v.length() > 0) v.normalize().scale(this.speed * (this.slow ? 0.7 : 1));
    const dt = Math.min(0.05, this.scene.game.loop.delta / 1000 || 0.016);
    if (v.lengthSq()) this.momentum.add(v.clone().subtract(this.momentum).scale(Math.min(1, this.accel * dt / Math.max(1, v.length()))));
    else { const d = Math.max(0, 1 - this.drag * dt / Math.max(1, this.momentum.length())); this.momentum.scale(d); }
    if (this.momentum.length() < 2) this.momentum.set(0, 0);
    this.setVelocity(this.momentum.x, this.momentum.y);
    if (x || y) {
      this.dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
      this.anims.play(`player-walk-${this.dir}`, true);
    } else { this.anims.stop(); this.setFrame(`${this.dir}_0`); }
    this.setDepth(this.y);
  }
}
