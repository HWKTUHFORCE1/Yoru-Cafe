import OutdoorScene from './OutdoorScene.js';
import { Save } from '../core/SaveManager.js';

export default class TownScene extends OutdoorScene {
  constructor() { super('Town'); }
  guide() { return 'Rural town: visit the Bamboo Trail for a peaceful walk, or visit the Pet Shop for pets and pet food, the General Store and Farm Stand for supplies, or take the train to the Big City for special goods.'; }
  goCafe() { Save.data.arrive = 'town'; Save.write(); this.scene.sleep(); this.scene.run('Cafe'); }
  create() {
    super.create();
    const grove = this.add.graphics().setDepth(320);
    grove.fillStyle(0x315f3c, 1);
    [0, 13, 27, 42].forEach((dx, i) => {
      grove.fillRect(655 + dx, 294 - (i % 2) * 5, 5, 38);
      grove.fillStyle(0x79a96b, 1).fillRect(656 + dx, 294 - (i % 2) * 5, 2, 38);
      grove.fillStyle(0x477c4c, 1);
      grove.fillTriangle(657 + dx, 291, 640 + dx, 282, 651 + dx, 294);
      grove.fillTriangle(658 + dx, 290, 675 + dx, 281, 664 + dx, 295);
      grove.fillStyle(0x315f3c, 1);
    });
    this.add.text(675, 272, 'BAMBOO TRAIL', {
      fontFamily: 'monospace', fontSize: '8px', color: '#e7f4d5',
      backgroundColor: '#244332', padding: { x: 3, y: 2 }
    }).setOrigin(0.5, 1).setDepth(321);
    this.spots.push({
      x: 675, y: 330, label: 'Walk to the Bamboo Forest',
      act: () => this.bamboo()
    });
  }
  bamboo() {
    Save.data.arrive = 'town'; Save.write();
    this.scene.sleep(); this.scene.run('Bamboo');
  }
  train() {
    this.modal = true;
    this.scene.launch('List', { title: 'Train to the Big City', rows: [
      { label: 'Ride the train (\u00a5300)', jp: '電車', fn: () => this.travel('City', 'train', 300) },
      { label: 'Stay in town', fn: () => {} }
    ] });
  }
  mapDef() {
    const lamps = [170, 310, 450, 590].map((x) => ({ key: 'lamp_post', x, y: 214, solid: [6, 4] }));
    return {
      ground: 'ground', station: 560, welcome: 'Welcome to the rural town! Walk up to a door and press the action button.', bright: false,
      paths: [{ x: 0, y: 168, w: 960, h: 48, tile: 'path' }, { x: 500, y: 216, w: 120, h: 144, tile: 'path' }, { x: 640, y: 168, w: 240, h: 48, tile: 'path' }, { x: 760, y: 216, w: 48, h: 200, tile: 'path' }],
      puddles: [[120, 196], [260, 188], [400, 204], [540, 190], [560, 280], [760, 198], [900, 190]],
      spawn: { x: 90, y: 176 }, spawns: { town: { x: 90, y: 178 }, train: { x: 560, y: 344 } },
      buildings: [
        { key: 'b_cafe', x: 90, y: 150, name: 'Yoru Cafe', jp: '夜カフェ', label: 'Enter Yoru Cafe', act: () => this.goCafe() },
        { key: 'b_pet', x: 230, y: 150, name: 'Pet Shop', jp: 'ペットショップ', label: 'Pet Shop', act: () => this.shop('pet') },
        { key: 'b_general', x: 370, y: 150, name: 'General Store', jp: '雑貨屋', label: 'General Store', act: () => this.shop('general') },
        { key: 'b_farm', x: 510, y: 150, name: 'Farm Stand', jp: '農家', label: 'Farm Stand', act: () => this.shop('farm') },
        { key: 'b_station', x: 560, y: 330, name: 'Train Station', jp: '駅', label: 'Train to the Big City', act: () => this.train() },
        { key: 'b_farm', x: 730, y: 150, name: 'Orchard Market', jp: '果樹園', label: 'Farm Stand', act: () => this.shop('farm') },
        { key: 'b_general', x: 870, y: 150, name: 'Riverside Market', jp: '市場', label: 'General Store', act: () => this.shop('general') }
      ],
      decor: [
        { key: 'tree', seasonal: true, x: 28, y: 132, solid: [10, 6] }, { key: 'tree', seasonal: true, x: 622, y: 140, solid: [10, 6] }, { key: 'tree', seasonal: true, x: 44, y: 270, solid: [10, 6] },
        { key: 'tree', seasonal: true, x: 260, y: 300, solid: [10, 6] }, { key: 'tree', seasonal: true, x: 440, y: 310, solid: [10, 6] },
        { key: 'tree', seasonal: true, x: 104, y: 340, solid: [10, 6] }, { key: 'tree', seasonal: true, x: 560, y: 286, solid: [10, 6] },
        { key: 'pine', seasonal: true, x: 276, y: 252, solid: [8, 6] }, { key: 'pine', seasonal: true, x: 390, y: 350, solid: [8, 6] },
        { key: 'bench', x: 300, y: 280, solid: [26, 6] },
        { key: 'pine', seasonal: true, x: 22, y: 340, solid: [8, 6] }, { key: 'pine', seasonal: true, x: 330, y: 340, solid: [8, 6] }, { key: 'pine', seasonal: true, x: 622, y: 270, solid: [8, 6] },
        { key: 'pond', seasonal: true, x: 150, y: 300, solid: [74, 24] },
        { key: 'bush', seasonal: true, x: 165, y: 160 }, { key: 'bush', seasonal: true, x: 300, y: 160 }, { key: 'bush', seasonal: true, x: 440, y: 160 }, { key: 'bush', seasonal: true, x: 570, y: 160 }, { key: 'bush', seasonal: true, x: 70, y: 220 },
        { key: 'bench', x: 360, y: 262, solid: [26, 6] }, ...lamps
      ],
      glows: []
    };
  }
}
