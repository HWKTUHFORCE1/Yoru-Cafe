import Phaser from 'phaser';
import { buildTextures } from '../assets/spriteFactory.js';
import { buildTown } from '../assets/spritesTown.js';
import { buildCafe2 } from '../assets/spritesCafe.js';
import { Save } from '../core/SaveManager.js';
import { Audio } from '../core/Audio.js';

export default class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    Save.load(); buildTextures(this); buildTown(this); buildCafe2(this);
    ['player', 'cust0', 'cust1', 'cust2', 'cust3'].forEach((k) => ['down', 'up', 'left', 'right'].forEach((d) => {
      if (!this.anims.exists(`${k}-walk-${d}`)) this.anims.create({ key: `${k}-walk-${d}`, frames: [1, 0, 3, 2].map((f) => ({ key: k, frame: `${d}_${f}` })), frameRate: 8, repeat: -1 });
    }));
    Audio.init();
    this.scene.start('Title');
  }
}
