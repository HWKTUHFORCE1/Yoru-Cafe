import Phaser from 'phaser';
import Controls from '../core/Controls.js';
import { Save } from '../core/SaveManager.js';
import { SHOPS } from '../data/shops.js';
import { panel, txt, CJK } from '../ui/ui.js';
import { Preview3D } from '../view3d/Preview3D.js';

const yen = '\u00a5';

export default class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }
  init(d) { this.shop = SHOPS[d.shop]; }
  create() {
    this.ctrl = new Controls(this); this.idx = 0;
    this.add.rectangle(0, 0, 640, 360, 0x000000, 0.6).setOrigin(0).setInteractive();
    panel(this, 24, 14, 592, 332); this.layer = this.add.container(0, 0); this.render();
  }
  owned(it) {
    const D = Save.data;
    if (it.pet) return D.pets.some((p) => p.kind === it.pet.kind);
    if (it.unlock) return D.unlocked.includes(it.unlock);
    if (it.up) return D.upgrades.includes(it.up);
    return false;
  }
  buy() {
    const it = this.shop.items[this.idx], D = Save.data, say = (m) => this.game.events.emit('toast', m);
    if (this.owned(it)) { say('You already have this.'); return; }
    if (D.money < it.price) { say('Not enough money.'); return; }
    D.money -= it.price;
    if (it.give && it.delivery) {
      D.spent += it.price;
      // Shipments are delivered to the café after a short in-game delay.
      const queued = D.pending.filter((p) => p.delivery === 'general-store').length;
      D.pending.push({ t: 28 + queued * 12, contents: { ...it.give }, delivery: 'general-store' });
      say(`${it.name} ordered! The General Store will ship it to your café.`);
    } else if (it.give) { Object.entries(it.give).forEach(([k, v]) => { D.stock[k] = (D.stock[k] || 0) + v; }); D.spent += it.price; say(`Bought ${it.name}.`); }
    if (it.pet) { D.pets.push({ kind: it.pet.kind, name: it.pet.name, hunger: 0.3 }); say(`${it.pet.name} is coming home with you! Find them in the cafe.`); }
    if (it.unlock) { D.unlocked.push(it.unlock); say('New recipe unlocked! Check the espresso bar or prep table.'); }
    if (it.up) { D.upgrades.push(it.up); say(`${it.name} installed!`); }
    Save.write(); this.render();
  }
  close() { Preview3D.hide(this); this.scene.stop(); this.game.events.emit('modal-closed'); }
  render() {
    this.layer.removeAll(true); const add = (o) => { this.layer.add(o); return o; }, D = Save.data, items = this.shop.items;
    add(txt(this, 40, 24, this.shop.title.toUpperCase(), { size: 12, color: '#ffd98a' }));
    add(this.add.text(600, 24, this.shop.jp, { fontFamily: CJK, fontSize: '12px', color: '#c9a060' }).setOrigin(1, 0));
    items.forEach((it, i) => {
      const y = 50 + i * 21, sel = i === this.idx, own = this.owned(it), col = own ? '#7a6a58' : sel ? '#ffd98a' : '#f1e2c0';
      const t = add(txt(this, 40, y, (sel ? '> ' : '  ') + it.name, { size: 9, color: col })); t.setInteractive({ useHandCursor: true }); t.on('pointerdown', () => { if (this.idx === i) this.buy(); else { this.idx = i; this.render(); } });
      add(txt(this, 330, y, own ? 'OWNED' : `${yen}${it.price}`, { size: 9, color: col, origin: 1, originY: 0 }));
    });
    const it = items[this.idx];
    add(txt(this, 360, 52, it.name, { size: 11, color: '#fff4c8', wrap: 230 }));
    add(txt(this, 360, 90, it.desc, { size: 9, wrap: 230 }));
    this.preview(it);
    const have = it.give && !it.delivery ? Object.keys(it.give).map((k) => `You have ${D.stock[k] || 0}`).join(', ') : '';
    if (have) add(txt(this, 360, 160, have, { size: 9, color: '#9be08a' }));
    if (it.delivery) add(txt(this, 360, 160, 'Ships to your café. Collect the box at the entrance, then unpack it at STORAGE.', { size: 8, color: '#9be08a', wrap: 230 }));
    add(txt(this, 360, 300, `Your money: ${yen}${D.money}`, { size: 10, color: '#9be08a' }));
    add(txt(this, 320, 328, this.ctrl.usingPad ? 'D-pad: choose    [A] order    [B] leave' : this.ctrl.usingTouch ? 'Tap an item to look, tap it again to order' : 'Up/Down: choose    [E / click] order    [Q] leave', { size: 8, color: '#a08060', origin: 0.5, originY: 0 }));
  }
  // the highlighted item turns in 3D below its description
  preview(it) {
    const rect = { x: 418, y: 198, w: 120, h: 94 };
    if (!Preview3D.show(this, rect, () => {})) return;
    const { paint, view } = Preview3D.forShopItem(it);
    Preview3D.show(this, rect, paint, view);
  }
  update() {
    const c = this.ctrl; c.update(); const n = this.shop.items.length;
    if (c.pressed('down')) { this.idx = (this.idx + 1) % n; this.render(); }
    if (c.pressed('up')) { this.idx = (this.idx + n - 1) % n; this.render(); }
    if (c.pressed('act')) this.buy();
    if (c.pressed('back') || c.pressed('menu')) this.close();
  }
}
