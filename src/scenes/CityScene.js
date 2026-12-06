import OutdoorScene from './OutdoorScene.js';

export default class CityScene extends OutdoorScene {
  constructor() { super('City'); }
  guide() { return 'Big City: the Department Store sells special ingredients and recipe books, the Equipment Shop sells upgrades, and the Pet Boutique has rare pets.'; }
  train() {
    this.modal = true;
    this.scene.launch('List', { title: 'Train home', rows: [
      { label: 'Ride back to the rural town (free)', jp: '電車', fn: () => this.travel('Town', 'train', 0) },
      { label: 'Stay in the city', fn: () => {} }
    ] });
  }
  mapDef() {
    const lamps = [60, 210, 380, 530].map((x) => ({ key: 'lamp_post', x, y: 214, solid: [6, 4] }));
    return {
      ground: 'walk', station: 570, welcome: 'The Big City! Special goods, upgrades and rare pets are sold here.', bright: true, skyline: true,
      paths: [{ x: 0, y: 214, w: 960, h: 48, tile: 'road' }, { x: 720, y: 262, w: 48, h: 170, tile: 'walk' }],
      puddles: [[100, 240], [300, 236], [480, 244], [740, 244], [900, 244]],
      spawn: { x: 570, y: 352 }, spawns: { train: { x: 570, y: 352 } },
      buildings: [
        { key: 'b_dept', x: 120, y: 206, name: 'Department Store', jp: 'デパート', label: 'Department Store', color: '#ff9ad0', act: () => this.shop('dept') },
        { key: 'b_equip', x: 290, y: 206, name: 'Equipment Shop', jp: '機械屋', label: 'Equipment Shop', color: '#80e8ff', act: () => this.shop('equip') },
        { key: 'b_boutique', x: 460, y: 206, name: 'Pet Boutique', jp: 'ペットブティック', label: 'Pet Boutique', color: '#ffb0e0', act: () => this.shop('boutique') },
        { key: 'b_cstation', x: 570, y: 346, name: 'City Station', jp: '駅', label: 'Train home', act: () => this.train() },
        { key: 'b_dept', x: 730, y: 206, name: 'Fashion Arcade', jp: 'アーケード', label: 'Department Store', color: '#ff9ad0', act: () => this.shop('dept') },
        { key: 'b_equip', x: 890, y: 206, name: 'Tech District', jp: 'テック', label: 'Equipment Shop', color: '#80e8ff', act: () => this.shop('equip') }
      ],
      decor: [
        { key: 'planter', x: 40, y: 250 }, { key: 'planter', x: 200, y: 250 }, { key: 'planter', x: 370, y: 250 }, { key: 'planter', x: 540, y: 250 }, { key: 'planter', x: 110, y: 300 }, { key: 'planter', x: 270, y: 300 }, { key: 'planter', x: 440, y: 300 },
        { key: 'bench', x: 360, y: 330, solid: [26, 6] }, { key: 'bench', x: 80, y: 330, solid: [26, 6] },
        { key: 'tree', seasonal: true, x: 30, y: 340, solid: [10, 6] }, { key: 'tree', seasonal: true, x: 300, y: 340, solid: [10, 6] }, { key: 'tree', seasonal: true, x: 430, y: 330, solid: [10, 6] },
        { key: 'bench', x: 200, y: 330, solid: [26, 6] }, ...lamps
      ],
      glows: [[120, 160, 1.6, 0.5, 0xff60b0], [290, 170, 1.5, 0.5, 0x60e0ff], [460, 170, 1.5, 0.5, 0xff80d0], [730, 160, 1.5, 0.5, 0xff60b0], [890, 170, 1.5, 0.5, 0x60e0ff]]
    };
  }
}
