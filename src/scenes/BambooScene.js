import Phaser from 'phaser';
import OutdoorScene from './OutdoorScene.js';
import { Save } from '../core/SaveManager.js';
import { LANTERNS } from '../view3d/outdoorModel.js';

export default class BambooScene extends OutdoorScene {
  constructor() { super('Bamboo'); }

  mapDef() {
    return {
      ground: 'ground',
      welcome: 'Bamboo Forest. Take a quiet walk and listen to the waterfall.',
      bright: true,
      paths: [
        { x: 0, y: 170, w: 960, h: 54, tile: 'walk' },
        { x: 180, y: 224, w: 54, h: 118, tile: 'walk' },
        { x: 180, y: 288, w: 430, h: 48, tile: 'walk' },
        { x: 570, y: 224, w: 54, h: 90, tile: 'walk' }
      ],
      puddles: [],
      spawn: { x: 90, y: 188 },
      spawns: { town: { x: 90, y: 188 } },
      buildings: [],
      decor: [
        { key: 'pond', seasonal: true, x: 760, y: 300, solid: [92, 30] },
        { key: 'bush', seasonal: true, x: 665, y: 280 },
        { key: 'bush', seasonal: true, x: 846, y: 282 },
        { key: 'bush', seasonal: true, x: 700, y: 340 },
        { key: 'bush', seasonal: true, x: 830, y: 344 },
        { key: 'bench', x: 430, y: 310, solid: [26, 6] }
      ],
      glows: []
    };
  }

  create() {
    super.create();
    this.drawBamboo();
    this.drawWaterfall();
    // in 3D the cliff is solid, unlike its flat 2D drawing; the lanterns only exist there, and are solid too
    [[674, 228, 172, 47], ...LANTERNS.map(([x, y]) => [x - 6, y - 6, 12, 12])].forEach((r) => this.addSolid3D(...r));
    this.addSolid3D(838, 298, 30, 14); // the bamboo water rocker by the pool
    this.add.text(90, 143, '← BACK TO TOWN', {
      fontFamily: 'monospace', fontSize: '8px', color: '#fff4c8',
      backgroundColor: '#244332', padding: { x: 4, y: 2 }
    }).setOrigin(0.5, 1).setDepth(900);
    this.spots.push({
      x: 90, y: 188, label: 'Return to town',
      act: () => {
        Save.data.arrive = 'town';
        Save.write();
        this.scene.sleep();
        this.scene.run('Town');
      }
    });
    this.add.text(758, 185, 'WATERFALL', {
      fontFamily: 'monospace', fontSize: '8px', color: '#e6f8ff',
      stroke: '#24506a', strokeThickness: 3
    }).setOrigin(0.5).setDepth(800);
  }

  drawBamboo() {
    // Layered bamboo groves frame the walkable trail without blocking the path.
    const positions = [
      [34, 154], [72, 150], [128, 152], [270, 146], [320, 150],
      [382, 145], [480, 150], [535, 146], [650, 152], [885, 150],
      [930, 155], [40, 390], [120, 420], [280, 405], [360, 420],
      [510, 405], [650, 420], [900, 400]
    ];
    positions.forEach(([x, y], i) => {
      const g = this.add.graphics().setDepth(y - 1);
      const h = 62 + (i % 4) * 9;
      g.fillStyle(0x315f3c, 0.95).fillRect(x - 3, y - h, 6, h);
      g.fillStyle(0x79a96b, 0.9).fillRect(x - 2, y - h, 2, h);
      g.lineStyle(1, 0x244b32, 0.95);
      for (let yy = y - h + 12; yy < y; yy += 15) {
        g.lineBetween(x - 4, yy, x + 4, yy);
      }
      g.fillStyle(0x477c4c, 0.95);
      g.fillPoints([
        new Phaser.Geom.Point(x, y - h + 4),
        new Phaser.Geom.Point(x - 24 - (i % 3) * 4, y - h - 8),
        new Phaser.Geom.Point(x - 8, y - h + 3)
      ], true);
      g.fillPoints([
        new Phaser.Geom.Point(x, y - h + 10),
        new Phaser.Geom.Point(x + 25 + (i % 2) * 5, y - h - 3),
        new Phaser.Geom.Point(x + 8, y - h + 10)
      ], true);
      if (i % 2 === 0) {
        this.tweens.add({ targets: g, angle: { from: -0.7, to: 0.7 }, duration: 2600 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      if (y < 220) { this.addSolid(x, y - 12, 9, 12); this.physics.add.collider(this.player, this.solids[this.solids.length - 1]); }
    });
  }

  drawWaterfall() {
    // Cliff face and falling water.
    const cliff = this.add.graphics().setDepth(2);
    cliff.fillStyle(0x596d59, 1).fillRoundedRect(690, 188, 140, 82, 8);
    cliff.fillStyle(0x75866b, 1).fillRect(698, 194, 124, 8);
    cliff.fillStyle(0x9ac9d5, 0.96).fillRect(728, 208, 64, 70);
    cliff.fillStyle(0xd8f4f4, 0.85).fillRect(738, 208, 9, 68);
    cliff.fillStyle(0x75b9ce, 0.8).fillRect(760, 208, 7, 68);
    cliff.fillStyle(0xaddde4, 0.75).fillRect(781, 208, 5, 68);

    const pool = this.add.graphics().setDepth(3);
    pool.fillStyle(0x397d9b, 0.9).fillEllipse(760, 292, 126, 48);
    pool.lineStyle(2, 0xa8e4e8, 0.75).strokeEllipse(760, 292, 126, 48);
    this.addSolid(760, 300, 92, 26); this.physics.add.collider(this.player, this.solids[this.solids.length - 1]);

    this.waterShimmers = [];
    for (let i = 0; i < 8; i++) {
      const ripple = this.add.ellipse(735 + (i % 4) * 17, 282 + Math.floor(i / 4) * 13, 9 + (i % 3) * 3, 2, 0xd8f7f5, 0.7).setDepth(4);
      this.tweens.add({ targets: ripple, alpha: 0.08, scaleX: 1.8, duration: 900 + i * 130, delay: i * 110, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.waterShimmers.push(ripple);
    }
    for (let i = 0; i < 12; i++) {
      const drop = this.add.rectangle(733 + (i % 5) * 13, 218 + (i * 11) % 55, 2, 5, 0xd8f7ff, 0.8).setDepth(5);
      this.tweens.add({ targets: drop, y: 281 + (i % 3) * 3, alpha: 0.15, duration: 500 + (i % 4) * 120, delay: i * 90, repeat: -1, onRepeat: () => { drop.y = 214; drop.alpha = 0.8; } });
    }
    // Soft mist drifting near the foot of the falls.
    for (let i = 0; i < 5; i++) {
      const mist = this.add.ellipse(760 + i * 10 - 20, 270 + (i % 2) * 8, 22, 7, 0xe3fbff, 0.16).setDepth(5);
      this.tweens.add({ targets: mist, x: mist.x + 18, alpha: 0.04, duration: 2400 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  guide() { return 'Take a peaceful walk through the bamboo grove and visit the waterfall.'; }
}
