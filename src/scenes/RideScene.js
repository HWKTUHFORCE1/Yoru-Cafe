import Phaser from 'phaser';
import Controls from '../core/Controls.js';
import Ride, { RIDE } from '../core/Ride.js';
import { Audio } from '../core/Audio.js';
import { Save } from '../core/SaveManager.js';
import { View3D } from '../view3d/View3D.js';
import { txt, CJK } from '../ui/ui.js';

// The ride between the two stations, in whichever view you are playing in.
export default class RideScene extends Phaser.Scene {
  constructor() { super('Ride'); }
  init(d) { this.d = d || {}; }

  create() {
    const { from = 'Town', to = 'City' } = this.d;
    this.ride = new Ride(from, to); this.controls = new Controls(this); this.leaving = false; this.modal = false;
    this.busy = true; // the view cannot be switched in the middle of a ride
    this.player = { x: -30, y: 17 }; // your seat (3D camera position)
    const has3d = View3D.attach(this, 'ride', 0.5);
    this.view3d = has3d && View3D.three;
    this.events.once('shutdown', () => View3D.detach(this));
    if (this.view3d) this.cameras.main.setVisible(false);
    else this.buildFlat();
    Audio.chime(); Audio.rumble(RIDE.duration);
  }

  /* ---------- the 2D picture ---------- */
  buildFlat() {
    this.cameras.main.setVisible(true);
    this.outside = this.add.graphics().setDepth(0);
    const g = this.add.graphics().setDepth(2);
    // carriage wall with three windows cut into it
    const wall = (x, y, w, h, c) => g.fillStyle(c, 1).fillRect(x, y, w, h);
    wall(0, 0, 640, 96, 0x355f57); wall(0, 232, 640, 128, 0x355f57);
    [[0, 40], [200, 20], [420, 20], [600, 40]].forEach(([x, w]) => wall(x, 96, w, 136, 0x355f57));
    [[40, 160], [220, 200], [440, 160]].forEach(([x, w]) => { g.lineStyle(4, 0xc89a58, 1).strokeRect(x, 96, w, 136); wall(x + w / 2 - 2, 96, 4, 136, 0xc89a58); });
    wall(0, 262, 640, 40, 0x8a2f3a); wall(0, 252, 640, 12, 0xa03a46); wall(0, 302, 640, 58, 0x5a3a22);
    wall(0, 62, 640, 3, 0xd9a24a);
    this.straps = this.add.graphics().setDepth(3);
    this.add.sprite(150, 300, 'player', 'up_0').setOrigin(0.5, 1).setScale(4).setDepth(4);
    this.add.image(500, 268, 'cat3').setOrigin(0.5, 1).setScale(2.5).setDepth(4);
    this.add.rectangle(320, 130, 236, 38, 0x140e0a, 0.92).setDepth(5);
    this.board = this.add.text(320, 123, '', { fontFamily: CJK, fontSize: '11px', color: '#ffb45a' }).setOrigin(0.5).setDepth(6);
    this.board2 = txt(this, 320, 140, '', { size: 8, origin: 0.5 }).setDepth(6);
    txt(this, 320, 322, '[E / click] skip the ride', { size: 8, color: '#fff4c8', origin: 0.5 }).setDepth(6);
    this.input.on('pointerdown', () => { this.tapped = true; });
    this.drawFlat(0);
  }

  drawFlat(time) {
    const g = this.outside, r = this.ride, winter = Save.data.season === 'winter', S = RIDE.segment;
    g.clear().fillStyle(winter ? 0x34405e : 0x241f3a, 1).fillRect(0, 96, 640, 136);
    g.fillStyle(0xf4ecd0, 1).fillCircle(540, 122, 9);
    const first = Math.floor((r.dist - 360) / S);
    for (let n = first; n <= first + 4; n++) {
      const x = n * S - r.dist + 320, kind = r.sceneryAt(n);
      const box = (dx, y, w, h, c) => g.fillStyle(c, 1).fillRect(Math.round(x + dx), y, w, h);
      if (kind === 'tunnel') {
        box(0, 96, S + 1, 136, 0x0e0c14);
        for (let i = 20; i < S; i += 80) box(i, 132, 18, 5, 0xffb45a);
      } else if (kind === 'platform') {
        box(0, 200, S + 1, 32, 0x8a8478); box(0, 200, S + 1, 3, 0xffd24a); box(0, 108, S + 1, 10, 0x5a3a2a);
        for (let i = 30; i < S; i += 90) { box(i, 118, 5, 82, 0x4a2e1c); box(i - 8, 126, 12, 14, 0xffb866); }
      } else if (kind === 'City') {
        box(0, 212, S + 1, 20, 0x242030);
        for (let i = 0; i < 4; i++) {
          const h = 56 + ((((n * 7 + i * 13) % 11) + 11) % 11) * 7;
          box(i * 60 + 4, 212 - h, 46, h, i % 2 ? 0x2f3560 : 0x343054);
          for (let y = 220 - h; y < 202; y += 14) for (let c = 6; c < 40; c += 11) if (Math.abs((n * 31 + i * 17 + y + c) % 5) > 1) box(i * 60 + 4 + c, y, 5, 7, 0xffd98a);
        }
      } else {
        box(0, 192, S + 1, 40, 0x1f3a2c);
        for (let i = 0; i < 6; i++) g.fillStyle(i % 2 ? 0x1d3a2a : 0x2c5238, 1).fillTriangle(x + i * 40, 198, x + i * 40 + 16, 156 + (i % 3) * 10, x + i * 40 + 32, 198);
        box(70, 184, 50, 26, 0x5a4434); box(64, 176, 62, 9, 0x2a3048); box(80, 192, 10, 10, 0xffd27a); box(100, 192, 10, 10, 0xffbe68);
        box(190, 150, 3, 70, 0x3b2d24);
      }
    }
    this.straps.clear();
    for (let i = 0; i < 9; i++) {
      const x = 50 + i * 68, sway = Math.sin(time / 320 + i * 0.5) * 6 * r.speed + r.accel * 12;
      this.straps.lineStyle(2, 0xd8c49a, 1).lineBetween(x, 64, x + sway, 84).strokeCircle(x + sway, 91, 6);
    }
    this.board.setText(`${r.arrived ? '到着' : '次は'}  ${r.to.jp}`);
    this.board2.setText(`${r.arrived ? 'Arriving at' : 'Next stop:'} ${r.to.name}`);
  }

  update(time, dt) {
    const c = this.controls; c.update();
    const r = this.ride, was = r.arrived;
    r.update(Math.min(0.1, dt / 1000));
    if (!was && r.arrived) Audio.chime();
    const clicked = (this.view3d && View3D.consumeClick()) || this.tapped; this.tapped = false;
    if (r.t > 0.6 && (c.pressed('act') || clicked)) { r.skip(); Audio.hush(); }
    if (this.view3d) {
      View3D.controls(c, dt / 1000); // arrow keys and the right stick look around
      const left = RIDE.duration - r.t; if (left < 0.45) { View3D.fadeDir = 0; View3D.fade = Math.max(0, left / 0.45); }
    } else this.drawFlat(time);
    if (r.done && !this.leaving) { this.leaving = true; this.scene.stop(); this.scene.run(r.toKey); }
  }

  guide() { return ''; }
}
