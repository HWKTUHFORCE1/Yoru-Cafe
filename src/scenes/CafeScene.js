import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Pet from '../entities/Pet.js';
import Weather from '../systems/Weather.js';
import Lighting from '../systems/Lighting.js';
import Customers from '../systems/Customers.js';
import Controls from '../core/Controls.js';
import { Audio } from '../core/Audio.js';
import { Save } from '../core/SaveManager.js';
import { tickSeason } from '../systems/SeasonClock.js';
import { SUPPLIES, SPECIALS } from '../data/supplies.js';
import { PASTRIES, PASTRY_BY_ID, DRINK_BY_ID, BOBAS, isUnlocked } from '../data/recipes.js';
import { CJK } from '../ui/ui.js';
import { Multiplayer } from '../core/Multiplayer.js';
import { RoomSync } from '../core/RoomSync.js';
import CafeShare from '../core/CafeShare.js';
import { View3D } from '../view3d/View3D.js';
import { Presence, decodePosition } from '../core/Presence.js';
import { onViewMode, setBody, unstick, YAW_FOR_DIR } from '../core/viewMode.js';

const W = 640, H = 360, WALL = 138, NIGHT_LEN = 420;
const yen = (n) => `\u00a5${n}`;
const TABLES = [{ x: 73, y: 205 }, { x: 287, y: 208 }, { x: 298, y: 296 }, { x: 489, y: 300 }];

export default class CafeScene extends Phaser.Scene {
  constructor() { super('Cafe'); }

  create() {
    const D = Save.data;
    this.controls = new Controls(this);
    this.remotePlayers = new Map(); this.stateNetT = 0;
    this.solids = []; this.stations = []; this.floorBoxes = []; this.pets = []; this.inventorySlots = Array(5).fill(null); this.activeSlot = 0; this.carry = null; this.modal = false; this.saveT = 0; this.ending = false;
    this.oven = [{ item: null, t: 0, done: false }, { item: null, t: 0, done: false }]; this.toaster = { item: null, t: 0, done: false };
    this.physics.world.setBounds(6, 142, W - 12, H - 146);
    this.buildRoom(); this.buildFurniture();
    this.player = new Player(this, 214, 236);
    this.has3d = View3D.attach(this); // false only without WebGL2: the 2D view stays
    this.setViewMode();
    this.events.once('shutdown', () => View3D.detach(this));
    this.nameTag = this.add.text(this.player.x, this.player.y - 30, Multiplayer.playerName, { fontFamily: 'monospace', fontSize: '7px', color: '#fff4c8', backgroundColor: '#24150f', padding: { x: 2, y: 1 } }).setOrigin(0.5).setDepth(9400);
    Presence.in('Cafe').forEach((p) => this.addRemotePlayer({ id: p.id, name: p.name, position: p }));
    this.netOff = [
      Multiplayer.on('playerJoined', (m) => this.addRemotePlayer(m.player)),
      Multiplayer.on('playerUpdate', (m) => this.updateRemotePlayer(m.player)),
      Multiplayer.on('playerLeft', (m) => this.removeRemotePlayer(m.playerId)),
      Multiplayer.on('hostChanged', () => this.toast('The room host has changed.')) ,
      RoomSync.onChange(() => this.syncShared())
    ];
    this.events.once('shutdown', () => { (this.netOff || []).forEach((off) => off()); });
    this.solids.forEach((z) => this.physics.add.collider(this.player, z));
    this.blocked = (x, y) => this.solids.some((z) => Phaser.Geom.Rectangle.Contains(Phaser.Geom.Rectangle.Inflate(z.getBounds(), 12, 12), x, y));
    this.syncPets();
    const seats = [];
    TABLES.slice(0, 3).forEach((t) => { seats.push({ x: t.x - 38, y: t.y - 3, face: 'right' }); seats.push({ x: t.x + 38, y: t.y - 3, face: 'left' }); });
    seats.push({ x: 444, y: 322, face: 'up' }, { x: 534, y: 322, face: 'up' });
    this.customers = new Customers(this, { door: { x: 197, y: 142 }, lane: 240, slotY: 254, slots: [476, 508, 540, 572], seats });
    if (D.nightT >= NIGHT_LEN && !(Multiplayer.roomId && !Multiplayer.isHost)) D.nightT = 0;
    this.share = new CafeShare(this); this.customers.say = (text) => this.share.say(text);
    this.events.once('shutdown', () => this.share.destroy());

    // these draw the 2D view; in 3D, weather and lighting are done by shaders
    this.weather = new Weather(this, this.winRects);
    this.lighting = new Lighting(this, W, H);
    [[13, 34], [247, 34], [380, 34]].forEach(([x, y]) => this.lighting.addGlow(x, y, 0.9, 0.9));
    [[142, 128, 0.9, 0.7], [156, 266, 1.4, 0.8], [520, 196, 1.2, 0.5], [500, 150, 1.0, 0.45], [540, 120, 1.0, 0.35], [440, 130, 0.9, 0.3], [83, 330, 1.2, 0.3], [330, 230, 2.2, 0.18], [490, 290, 1.6, 0.2]]
      .forEach(([x, y, sc, st]) => this.lighting.addGlow(x, y, sc, st));
    this.winRects.forEach((r) => this.lighting.addGlow(r.x + r.w / 2, r.y + r.h + 24, 1.8, 0.25));

    this.carryIcon = this.add.image(0, 0, 'cupmini').setDepth(9400).setVisible(false);
    this.prompt = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '8px', color: '#fff4c8', backgroundColor: '#2a1a10', padding: { x: 3, y: 1 } }).setOrigin(0.5, 1).setDepth(9500).setVisible(false);

    const onClosed = () => { this.modal = false; this.controls.sync(); }; // swallow the press that closed the menu
    const onDone = (item) => { this.carry = item; this.toast(`You made: ${item.name} ${'*'.repeat(item.stars)}`); };
    this.game.events.on('modal-closed', onClosed); this.game.events.on('craft-done', onDone);
    this.events.once('shutdown', () => { this.game.events.off('modal-closed', onClosed); this.game.events.off('craft-done', onDone); });
    this.events.on('wake', this.onWake, this);
    onViewMode(this, () => this.switchView());

    D.boxes.forEach((b) => this.spawnBoxSprite(b));
    this.applySeason(D.season, true);
    this.time.delayedCall(700, () => this.toast('Welcome to Yoru Cafe! Check the GOAL hint above the play area.'));
  }

  setViewMode() {
    this.view3d = this.has3d && View3D.three;
    this.cameras.main.setVisible(!this.view3d); // in 3D the scene still runs, View3D draws it
    setBody(this.player, this.view3d);
  }
  switchView() {
    this.setViewMode(); unstick(this, this.view3d, { x: 6, y: 142, w: W - 12, h: H - 146 });
    if (this.view3d) View3D.face(YAW_FOR_DIR[this.player.dir] ?? 0);
  }

  // only players who are inside the café have a body here
  addRemotePlayer(p) {
    if (!p || !p.id || p.id === Multiplayer.playerId || this.remotePlayers.has(p.id)) return;
    const pos = decodePosition(p.position || { x: 214, y: 236 });
    if (pos.area !== 'Cafe') return;
    const sp = this.add.sprite(pos.x, pos.y, 'player', 'down_0').setOrigin(0.5, 1).setDepth(236);
    const tag = this.add.text(sp.x, sp.y - 30, p.name || 'Barista', { fontFamily: 'monospace', fontSize: '7px', color: '#d7f2ff', backgroundColor: '#182532', padding: { x: 2, y: 1 } }).setOrigin(0.5).setDepth(9400);
    const carrySp = this.add.image(sp.x, sp.y - 15, 'cupmini').setDepth(9402).setVisible(false);
    this.remotePlayers.set(p.id, { sprite: sp, tag, carrySp, name: p.name || 'Barista' });
    this.updateRemotePlayer(p);
  }
  updateRemotePlayer(p) {
    if (!p || !p.id || p.id === Multiplayer.playerId) return;
    const pos = decodePosition(p.position);
    if (pos.area !== 'Cafe') { this.removeRemotePlayer(p.id); return; }
    if (!this.remotePlayers.has(p.id)) { this.addRemotePlayer(p); return; }
    const r = this.remotePlayers.get(p.id), oldX = r.sprite.x, oldY = r.sprite.y; r.sprite.setPosition(pos.x, pos.y).setDepth(pos.y + 1);
    const dir = pos.dir; r.dir = dir; r.carry = pos.carry;
    if (Math.hypot(r.sprite.x - oldX, r.sprite.y - oldY) > 1) r.sprite.anims.play(`player-walk-${dir}`, true); else { r.sprite.anims.stop(); r.sprite.setFrame(`${dir}_0`); }
    r.tag.setPosition(r.sprite.x, r.sprite.y - 30).setText(p.name || r.name);
    const carry = r.carry; r.carrySp.setVisible(!!carry).setPosition(r.sprite.x + (dir === 'left' ? -9 : 8), r.sprite.y - 13);
    if (carry) r.carrySp.setTexture(carry === 'box' ? 'box' : carry === 'pastry' || carry === 'tray' ? 'pastry_icon' : 'cupmini');
    r.name = p.name || r.name;
  }
  removeRemotePlayer(id) { const r = this.remotePlayers.get(id); if (r) { r.sprite.destroy(); r.tag.destroy(); r.carrySp.destroy(); this.remotePlayers.delete(id); } }

  get carry() { return this.inventorySlots?.[this.activeSlot] || null; }
  set carry(v) { if (this.inventorySlots) this.inventorySlots[this.activeSlot] = v; }

  onWake() {
    this.modal = false; this.controls.sync(); this.player.setPosition(197, 164); this.syncPets();
    if (this.view3d) View3D.face(Math.PI); // walk in facing the room
    if (this.weather.season !== Save.data.season) this.applySeason(Save.data.season, true); else Audio.setSeason(Save.data.season);
    this.toast('Back in the cafe.');
  }
  toast(m) { this.game.events.emit('toast', m); }
  // someone else in the room changed the café: redraw what you can see of it
  syncShared() {
    const boxes = Save.data.boxes;
    for (let i = this.floorBoxes.length - 1; i >= 0; i--) {
      const b = this.floorBoxes[i], now = boxes.find((e) => e === b.entry || (e.id && e.id === b.entry.id));
      if (now) b.entry = now; else { b.s.destroy(); this.floorBoxes.splice(i, 1); }
    }
    boxes.forEach((e) => { if (!this.floorBoxes.some((b) => b.entry === e)) this.spawnBoxSprite(e); });
    this.syncPets();
    if (this.scene.isActive() && this.weather.season !== Save.data.season && !this.seasonPending) { this.seasonPending = true; this.changeSeason(Save.data.season); }
  }
  syncPets() {
    const same = (a, b) => a.kind === b.kind && a.name === b.name;
    // after joining a room the pet list is a new copy: keep the pets that match, drop the rest
    for (let i = this.pets.length - 1; i >= 0; i--) {
      const pet = this.pets[i], now = Save.data.pets.find((e) => same(e, pet.e));
      if (!now) { pet.destroy(); this.pets.splice(i, 1); } else if (now !== pet.e) { now.hunger = pet.e.hunger; pet.e = now; }
    }
    Save.data.pets.forEach((e) => {
      if (!this.pets.some((p) => p.e === e)) this.pets.push(new Pet(this, e, Phaser.Math.Between(200, 560), Phaser.Math.Between(330, 352), this.blocked));
    });
  }
  petBonus() { return Math.min(0.12, this.pets.filter((p) => p.e.hunger < 0.7).length * 0.03); }

  applySeason(season, silent) {
    this.seasonPending = false; Save.data.season = season; this.weather.setSeason(season); this.lighting.setSeason(season); Audio.setSeason(season); Save.write();
    if (this.lanternSeason) this.lanternSeason.setText(season === 'spring' ? '桜' : '雪');
    this.game.events.emit('season-changed', season);
    if (!silent) this.toast(season === 'spring' ? 'It starts to rain...' : 'Snow begins to fall...');
  }
  changeSeason(next) { if (this.view3d) { View3D.fadeSeason(() => this.applySeason(next)); return; } const cam = this.cameras.main; cam.fadeOut(500, 10, 8, 20); cam.once('camerafadeoutcomplete', () => { this.applySeason(next); cam.fadeIn(700, 10, 8, 20); }); }

  addSolid(x, y, w, h) { const z = this.add.zone(x + w / 2, y + h / 2, w, h); this.physics.add.existing(z, true); this.solids.push(z); }
  place(key, x, y, o = {}) {
    const s = this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(o.depth ?? y);
    if (o.solid) this.addSolid(x - o.solid[0] / 2, y - o.solid[1], o.solid[0], o.solid[1]);
    return s;
  }
  jp(x, y, text, size, color, depth, extra = {}) { return this.add.text(x, y, text, { fontFamily: CJK, fontSize: `${size}px`, color, ...extra }).setOrigin(0.5).setDepth(depth); }
  label(x, y, s) { return this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: '6px', color: '#fff4c8', backgroundColor: '#2a1a10', padding: { x: 2, y: 1 } }).setOrigin(0.5, 1).setDepth(9300); }

  buildRoom() {
    this.add.tileSprite(0, WALL, W, H - WALL, 'floor').setOrigin(0).setDepth(0);
    this.add.tileSprite(399, 156, 231, 76, 'tile_floor').setOrigin(0).setDepth(0.3);
    this.add.tileSprite(0, 0, W, 102, 'wall_up').setOrigin(0).setDepth(1);
    this.add.tileSprite(0, 102, W, 32, 'wall_wood').setOrigin(0).setDepth(1);
    this.add.tileSprite(0, 134, W, 4, 'baseboard').setOrigin(0).setDepth(1.2);
    this.add.tileSprite(0, 0, W, 14, 'ceiling').setOrigin(0).setDepth(1.3);
    this.add.rectangle(0, WALL, W, 8, 0x000000, 0.3).setOrigin(0).setDepth(0.2);
    this.winRects = [
      { x: 26, y: 26, w: 110, h: 68, back: 'ob_L', frame: 'wf_L' },
      { x: 257, y: 26, w: 102, h: 68, back: 'ob_R', frame: 'wf_R' },
      { x: 164, y: 62, w: 66, h: 36, back: 'ob_D', frame: 'wf_D' }
    ];
    const noren = this.place('noren_big', 197, 60, { depth: 3.5 });
    ['カ', 'フ', 'ェ'].forEach((c, i) => this.jp(173 + i * 24, 40, c, 15, '#f0e4cc', 3.6, { fontStyle: 'bold' }));
    this.tweens.add({ targets: noren, scaleX: 0.98, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.place('banner_v', 143, 98, { depth: 1.6 }); this.jp(143, 40, 'お\n茶', 11, '#2a1a10', 1.7, { align: 'center' });
    this.place('andon', 142, 152, { solid: [18, 8] }); this.jp(142, 128, '営\n業\n中', 9, '#7e1f22', 160, { align: 'center', fontStyle: 'bold' });
    this.place('umbrella', 250, 152, { solid: [14, 7] });
    this.place('mat', 194, 180, { depth: 0.4 });
    this.place('clock', 372, 72, { depth: 1.6 });
    this.place('sign_big', 433, 46, { depth: 1.6 }); this.jp(433, 33, '夜カフェ', 17, '#ffd98a', 1.7, { fontStyle: 'bold' });
    this.place('chalk', 526, 72, { depth: 1.6 });
    [['コーヒー  ¥280', '#e8dcc0'], ['お菓子    ¥300', '#e8a8c8'], ['タピオカ  ¥520', '#a8d8e8']].forEach(([t, c], i) => this.jp(526, 28 + i * 14, t, 10, c, 1.7));
    this.place('poster_boba', 601, 78, { depth: 1.6 }); this.jp(601, 66, 'お茶', 9, '#7e1f22', 1.7);
    this.place('jars', 511, 100, { depth: 1.6 });
    [[13, '夜'], [247, null], [380, 'お']].forEach(([x, t]) => {
      this.place('lantern', x, 44, { depth: 3 });
      const k = this.jp(x, 30, t || '雪', 8, '#ffe8b0', 3.1, { fontStyle: 'bold' }); if (!t) this.lanternSeason = k;
    });
  }

  boxPos(i) { return { x: 224 + (i % 3) * 18, y: 174 + Math.floor(i / 3) * 14 }; }

  buildFurniture() {
    const L = (x, y, s) => this.label(x, y, s);
    this.place('bar_tap', 436, 156, { solid: [74, 18] }); this.jp(436, 141, 'タピオカ', 9, '#f0e4cc', 157, { fontStyle: 'bold' });
    this.place('bar_main', 526, 156, { solid: [106, 18] }); this.jp(540, 94, '珈琲', 8, '#ffcf70', 157, { fontStyle: 'bold' });
    this.place('fridge_big', 606, 158, { solid: [46, 20] });
    this.place('display_wide', 520, 231, { solid: [82, 22] });
    [578, 612].forEach((x) => this.place('counter_front', x, 231, { solid: [34, 22] })); this.addSolid(629, 209, 11, 22);
    this.place('plaque', 596, 229, { depth: 232 }); this.jp(596, 220, 'いらっしゃいませ', 8, '#7e1f22', 233, { fontStyle: 'bold' });
    this.place('register', 612, 208, { depth: 232 });
    this.place('boba', 558, 208, { depth: 232 }); this.place('boba', 570, 207, { depth: 232 }).setTint(0xe8c0d8);
    this.ovenText = L(392, 139, ''); this.toasterText = L(496, 163, ''); this.caseText = L(520, 205, '');
    L(436, 163, 'BOBA TEA'); L(540, 163, 'ESPRESSO'); L(606, 204, 'REGISTER');
    this.place('storage', 424, 232, { solid: [46, 24] }); L(424, 240, 'STORAGE');
    this.place('prep', 350, 156, { solid: [36, 16] }); L(350, 172, 'PREP TABLE');
    this.place('oven', 392, 156, { solid: [30, 16] }); L(392, 172, 'OVEN');
    L(197, 156, 'DOOR: TO TOWN');

    const S = (x, y, label, act) => this.stations.push({ x, y, label, act });
    S(540, 172, () => 'Espresso machine', () => this.openCraft('drink'));
    S(436, 172, () => 'Boba station', () => this.openCraft('boba'));
    S(496, 172, () => 'Toaster oven', () => this.toasterAct());
    S(520, 192, () => (this.carry && this.carry.type === 'tray' ? 'Pastry case: place tray' : 'Pastry case'), () => this.caseAct());
    S(606, 190, () => 'Register: sales / end day', () => this.registerMenu());
    S(606, 176, () => 'Fridge: view stock', () => this.stockList());
    S(392, 174, () => 'Oven', () => this.ovenAct());
    S(350, 174, () => 'Prep table: make pastries', () => this.openCraft('pastry'));
    S(424, 246, () => (this.carry && this.carry.type === 'box' ? 'Storage: put box away' : 'Storage shelves'), () => this.storageAct());
    S(197, 162, () => 'Go outside to town', () => this.goTown());

    this.place('plant', 29, 136, { solid: [14, 8] });
    TABLES.forEach((t, i) => {
      this.place('rtable', t.x, t.y, { solid: [34, 12] });
      if (i < 3) { this.place('chair_l', t.x - 38, t.y, { solid: [12, 6] }); this.place('chair_r', t.x + 38, t.y, { solid: [12, 6] }); }
    });
    this.place('zabuton', 444, 326, { depth: 326 }); this.place('zabuton', 534, 326, { depth: 326 });
    this.place('rug_blue', 94, 340, { depth: 0.5 });
    this.place('sofa_green', 83, 292, { solid: [98, 16] }); this.place('low_table', 84, 336, { solid: [54, 10] });
    this.place('floor_lamp', 156, 292, { solid: [12, 6] });
    this.place('plant', 27, 346, { solid: [14, 8] }); this.place('plant', 612, 350, { solid: [14, 8] });
    this.place('bonsai', 612, 282, { solid: [34, 10] });
    this.bowl = this.add.image(214, 346, 'bowl').setOrigin(0.5, 1).setDepth(346); this.bowlText = L(214, 334, '');
    S(214, 338, () => 'Pet bowl: add pet food', () => this.bowlAct());
  }

  spawnBoxSprite(entry) { const s = this.add.image(entry.x, entry.y, 'box').setOrigin(0.5, 1).setDepth(entry.y); this.floorBoxes.push({ entry, s }); }
  addFloorBox(contents, x, y, id) {
    if (id && Save.data.boxes.some((b) => b.id === id)) return;
    const i = Save.data.boxes.length, p = this.boxPos(i), e = { contents, x: x ?? p.x, y: y ?? p.y, ...(id ? { id } : {}) };
    Save.data.boxes.push(e); this.spawnBoxSprite(e); Save.write();
  }

  openModal(name, data) { this.modal = true; this.scene.launch(name, data); }
  openCraft(mode) {
    if (this.modal) return;
    if (this.carry) { this.toast('Your hands are full. Put it down first (Q / B) or serve it.'); return; }
    this.openModal('Craft', { mode });
  }
  list(title, rows, onClose) { this.openModal('List', { title, rows, onClose }); }
  goTown() {
    if (this.modal) return;
    if (this.carry) { this.toast('Put down what you are holding first (Q / B).'); return; }
    Save.data.arrive = 'cafe'; Save.write(); this.scene.sleep(); this.scene.run('Town');
  }
  stockList() {
    const st = Save.data.stock;
    const rows = [...SUPPLIES, ...SPECIALS].filter((s) => SUPPLIES.includes(s) || (st[s.id] || 0) > 0).map((s) => ({ label: s.name, jp: s.jp, right: `${st[s.id] || 0}`, color: (st[s.id] || 0) < 3 ? '#ff8a7a' : '#f1e2c0' }));
    this.list('Storage inventory', rows);
  }
  registerMenu() {
    this.list('Register', [
      { label: 'View tonight\'s sales', right: yen(Save.data.earned), fn: () => this.time.delayedCall(0, () => this.todayList()) },
      { label: 'End the day', right: 'Close cafe', fn: () => this.time.delayedCall(0, () => {
        if (!this.share.leading) { this.share.send({ endNight: true }); this.toast('Asked the player running the café to close for the night.'); } else if (!this.ending) this.endNight();
      }) },
      { label: 'Cancel' }
    ]);
  }
  todayList() {
    const D = Save.data;
    this.list(`Night ${D.day} so far`, [
      { label: 'Earned tonight', right: yen(D.earned) }, { label: 'Spent on supplies', right: yen(D.spent) }, { label: 'Money', right: yen(D.money) },
      { label: 'Customers served (total)', right: `${D.served}` }, { label: 'Cafe level', right: `${this.customers.level()}` }, { label: 'Happy pets (tip bonus)', right: `+${Math.round(this.petBonus() * 100)}%` }
    ]);
  }

  storageAct() {
    const c = this.carry;
    if (c && c.type === 'box') {
      const st = Save.data.stock; Object.entries(c.contents).forEach(([k, v]) => { st[k] = (st[k] || 0) + v; });
      this.carry = null; this.toast('Supplies stored on the shelves.'); Save.write();
    } else this.stockList();
  }
  bowlAct() {
    const D = Save.data;
    if (D.bowl >= 4) { this.toast('The bowl is already full.'); return; }
    if ((D.stock.petfood || 0) < 1) { this.toast('No pet food! Buy some at the Pet Shop in town.'); return; }
    D.stock.petfood--; D.bowl++; Save.write(); this.toast('You filled the pet bowl.');
  }
  ovenAct() {
    const c = this.carry;
    if (c && c.type === 'tray' && !c.baked) {
      const s = this.oven.find((o) => !o.item); if (!s) { this.toast('Both oven racks are busy.'); return; }
      s.item = c; s.t = 0; s.done = false; this.carry = null; this.toast(`${c.name} are baking.`); return;
    }
    const r = this.oven.find((o) => o.item && o.done);
    if (r && !c) {
      const it = r.item; it.baked = true;
      if (r.t > it.bake + 14) { it.stars = Math.max(1, it.stars - 1); this.toast('Slightly overbaked, but still tasty.'); }
      this.carry = it; r.item = null; this.toast(`${it.name} are ready. Put them in the pastry case.`); return;
    }
    this.toast(this.oven.some((o) => o.item) ? 'Still baking...' : 'Place a prepared tray here to bake.');
  }
  caseAct() {
    const c = this.carry, D = Save.data;
    if (c && c.type === 'tray') {
      if (!c.baked) { this.toast('Bake it first!'); return; }
      D.display[c.id] = (D.display[c.id] || 0) + c.qty; D.displayQ[c.id] = c.stars; this.carry = null; this.toast(`${c.name} added to the case.`); Save.write(); return;
    }
    if (c) { this.toast('Your hands are full.'); return; }
    const rows = PASTRIES.filter(isUnlocked).map((p) => ({
      label: p.name, right: `x${D.display[p.id] || 0}`, disabled: !(D.display[p.id] > 0),
      fn: () => {
        if ((D.stock.packaging || 0) < 1) { this.toast('Out of packaging! Order more.'); return; }
        D.stock.packaging--; D.display[p.id]--;
        this.carry = { type: 'pastry', id: p.id, name: p.name, price: p.price, stars: D.displayQ[p.id] || 2, warm: false, ingredients: Object.fromEntries(Object.entries(PASTRY_BY_ID[p.id].uses).map(([k, v]) => [k, v / PASTRY_BY_ID[p.id].batch])) }; Save.write();
      }
    }));
    this.list('Pastry case (take one)', rows);
  }
  toasterAct() {
    const t = this.toaster, c = this.carry;
    if (t.item) { if (t.done && !c) { this.carry = t.item; t.item = null; this.toast('Warm and toasty! Warm pastries earn bigger tips.'); } else this.toast('Still warming...'); return; }
    if (c && c.type === 'pastry' && !c.warm) { t.item = c; t.t = 0; t.done = false; this.carry = null; return; }
    this.toast('Put a pastry in the toaster oven to warm it up.');
  }

  selectSlot(i) {
    this.activeSlot = i; const item = this.inventorySlots[i];
    this.toast(`Slot ${i + 1}: ${item ? item.name : 'empty'}`);
  }

  // in first person a box goes down in front of you, if there is floor there
  dropSpot() {
    const here = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
    if (!this.view3d) return here;
    const x = Math.round(this.player.x + Math.sin(View3D.yaw) * 22), y = Math.round(this.player.y - Math.cos(View3D.yaw) * 22);
    return x > 12 && x < W - 12 && y > 152 && y < H - 4 && !this.blocked(x, y) ? { x, y } : here;
  }

  candidates() {
    const out = [], c = this.carry, D = Save.data;
    const actors = [this.player];
    const px = this.player.x, py = this.player.y - 6;
    this.stations.forEach((s) => out.push({ x: s.x, y: s.y, label: s.label(), act: s.act }));
    this.floorBoxes.forEach((b) => { if (!c) out.push({ x: b.entry.x, y: b.entry.y - 6, focus: [b.entry.x, 8, b.entry.y - 7], priority: 0.1, label: 'Pick up supply box', act: () => {
      this.carry = { type: 'box', name: 'Supply box', contents: b.entry.contents };
      b.s.destroy(); D.boxes.splice(D.boxes.indexOf(b.entry), 1); this.floorBoxes.splice(this.floorBoxes.indexOf(b), 1); Save.write();
    } }); });
    if (c && (c.type === 'drink' || c.type === 'pastry')) this.customers.waiting().forEach((cu) => out.push({ x: cu.sp.x, y: cu.sp.y - 8, focus: [cu.sp.x, 34, cu.sp.y - 4], reach: 80, priority: 0.35, kind: 'customer', label: `Serve ${c.name}`, act: () => {
      if (!c.pending) this.share.serve(cu, c);
    } }));
    this.pets.forEach((p) => {
      const treat = (D.stock.treats || 0) > 0 && p.e.hunger > 0.45;
      out.push({ x: p.x, y: p.y - 4, focus: [p.x, 10, p.y - 4], reach: 48, label: treat ? `Give ${p.e.name} a treat` : `Pet ${p.e.name}`, act: () => {
        if (treat) { D.stock.treats--; p.treat(); this.toast(`${p.e.name} loved the treat!`); } else { p.pet(); this.toast(`You pet ${p.e.name}.`); }
      } });
    });
    if (this.view3d) return View3D.pick(out, this);
    let best = null, bd = 28, who = this.player;
    out.forEach((o) => actors.forEach((a) => { const d = Phaser.Math.Distance.Between(a.x, a.y - 6, o.x, o.y); if (d < bd) { bd = d; best = o; who = a; } }));
    if (best) best.actor = who;
    return best;
  }

  guide() {
    const D = Save.data, c = this.carry, w = this.customers ? this.customers.waiting() : [];
    if (c) {
      if (c.type === 'box') return 'Carry the box to the STORAGE shelves (next to the counter) and press the action button.';
      if (c.type === 'tray') return c.baked ? 'Put the baked tray into the PASTRY CASE inside the counter.' : 'Put the tray into the OVEN (left side, under the window).';
      return w.length ? (this.view3d ? 'Look at the waiting customer and serve (you can reach across the counter).' : 'Leave the counter gap and stand in front of the counter next to the customer, then serve.') : 'Hold this until a customer orders it, or put it down.';
    }
    if (w.length) {
      const n = w[0].needs.find((x) => !x.done);
      if (n) return n.kind === 'pastry' ? `A customer wants ${n.name}: take one from the PASTRY CASE.` : `A customer wants ${n.name}: make it at the ${BOBAS.some((b) => b.id === n.id) ? 'BOBA TEA' : 'ESPRESSO'} station.`;
    }
    if (this.floorBoxes.length) return 'A store delivery has arrived near the entrance. Pick up the box and carry it to STORAGE.';
    if (this.pets.some((p) => p.e.hunger > 0.7) && D.bowl < 1) return 'A pet is hungry! Fill the pet bowl in the lounge (buy pet food at the Pet Shop in town).';
    const low = SUPPLIES.find((s) => (D.stock[s.id] || 0) < 2);
    if (low) return `Running low on ${low.name.toLowerCase()}. Visit the General Store in town to order a shipment.`;
    if (!Object.values(D.display).some((v) => v > 0)) return 'Bake pastries at the PREP TABLE so customers can order them. Customers wait about 2 minutes.';
    return 'All set. Relax, pet the animals, or visit the town through the door.';
  }

  endNight() {
    this.ending = true; const D = Save.data; this.customers.open = false;
    this.customers.list.slice().forEach((c) => c.destroy()); this.customers.list = [];
    if (this.share.shared) { this.share.said.push(`Night ${D.day} is over.`); this.share.broadcast(); }
    this.list(`Night ${D.day} complete`, [
      { label: 'Earned', right: yen(D.earned) }, { label: 'Spent on supplies', right: yen(D.spent) }, { label: 'Net', right: yen(D.earned - D.spent) },
      { label: 'Total money', right: yen(D.money) }, { label: 'Customers served (total)', right: `${D.served}` }
    ], () => { D.day++; D.nightT = 0; D.earned = 0; D.spent = 0; this.customers.open = true; this.ending = false; Save.write(); this.toast(`Night ${D.day} begins.`); });
  }

  update(time, dt) {
    const D = Save.data, s = dt / 1000, ctrl = this.controls;
    ctrl.update();
    this.player.slow = !!(this.carry && this.carry.type === 'box');
    this.player.update(this.view3d ? View3D.controls(ctrl, s) : ctrl, this.modal);
    if (this.view3d) this.player.dir = View3D.facingDir(); // other players see where you face
    this.nameTag.setPosition(this.player.x, this.player.y - 30).setText(Multiplayer.playerName);
    if (Multiplayer.roomId) {
      Presence.send('Cafe', s, this.player, this.carry?.type || null);
    }
    this.pets.forEach((p) => p.update(time, dt, this.bowl)); if (!this.view3d) { this.weather.update(dt); this.lighting.update(time); } 
    // in a room only one player runs the customers; the rest follow along
    this.share.tick(); const leading = this.share.leading;
    if (leading) this.customers.update(s); else this.customers.follow(s);

    const nxt = Multiplayer.roomId && !Multiplayer.isHost ? null : tickSeason(s); if (nxt) this.changeSeason(nxt);
    D.nightT += s;
    if (leading && D.nightT >= NIGHT_LEN && this.customers.open) { this.customers.open = false; this.share.say('Closing time! Serve the last customers.'); }
    if (leading && !this.customers.open && !this.ending && !this.modal && this.customers.list.length === 0) this.endNight();

    for (let i = D.pending.length - 1; i >= 0; i--) { D.pending[i].t -= s; if (D.pending[i].t <= 0) { const shipment = D.pending[i]; this.addFloorBox(shipment.contents, undefined, undefined, shipment.id); D.pending.splice(i, 1); this.toast(shipment.delivery === 'general-store' ? 'Your General Store shipment has arrived near the entrance!' : 'A delivery has arrived near the entrance!'); } }
    const ovenSpeed = D.upgrades.includes('oven_plus') ? 1.35 : 1;
    this.oven.forEach((o) => { if (o.item) { o.t += s * ovenSpeed; if (!o.done && o.t >= o.item.bake) { o.done = true; this.toast(`${o.item.name} are done baking!`); } } });
    if (this.toaster.item) { this.toaster.t += s; if (this.toaster.t >= 5 && !this.toaster.done) { this.toaster.done = true; this.toaster.item.warm = true; this.toast('The pastry is warm!'); } }
    this.ovenText.setText('OVEN: ' + this.oven.map((o) => (o.item ? (o.done ? 'READY' : `${Math.max(0, Math.ceil((o.item.bake - o.t) / ovenSpeed))}s`) : '-')).join(' | '));
    this.toasterText.setText(this.toaster.item ? (this.toaster.done ? 'TOASTER: WARM' : 'TOASTER: warming') : 'TOASTER');
    this.caseText.setText(`PASTRY CASE: ${Object.values(D.display).reduce((a, b) => a + b, 0)}`);
    this.bowl.setTexture(D.bowl > 0 ? 'bowl_full' : 'bowl'); this.bowlText.setText(`PET BOWL: ${D.bowl}`);

    this.carryIcon.setVisible(!!this.carry);
    if (this.carry) {
      const c = this.carry;
      const handX = this.player.dir === 'left' ? -9 : 8;
      const handY = this.player.dir === 'down' ? -11 : -13;
      this.carryIcon.setTexture(c.type === 'box' ? 'box' : c.type === 'drink' ? 'cupmini' : 'pastry_icon')
        .setPosition(this.player.x + handX, this.player.y + handY).setDepth(this.player.depth + 2);
      const col = c.type === 'drink' ? DRINK_BY_ID[c.id]?.color : c.type === 'box' ? null : PASTRY_BY_ID[c.id]?.color;
      if (col) this.carryIcon.setTint(Phaser.Display.Color.HexStringToColor(col).color); else this.carryIcon.clearTint();
    }

    const best = this.modal ? null : this.candidates();
    View3D.target = this.view3d ? best : null;
    this.prompt.setVisible(!!best);
    const clicked = this.view3d && View3D.consumeClick();
    if (best) {
      this.prompt.setPosition(best.x, best.y - 14).setText(`[${ctrl.usingPad ? 'A' : ctrl.usingTouch ? 'ACT' : 'E'}] ${best.label}`);
      if (ctrl.pressed('act') || clicked) best.act();
    }
    if (!this.modal) {
      if (ctrl.pressed('back') && this.carry && !this.carry.pending) {
        if (this.carry.type === 'box') { const at = this.dropSpot(); this.addFloorBox(this.carry.contents, at.x, at.y); this.toast('Box put down.'); } else {
          const refund = this.carry.ingredients || {}; Object.entries(refund).forEach(([k, v]) => { D.stock[k] = (D.stock[k] || 0) + v; });
          this.toast(Object.keys(refund).length ? 'Dropped item. All recipe ingredients returned to shop stock.' : 'Dropped item.');
        }
        this.carry = null; Save.write();
      }
      for (let i = 0; i < 5; i++) if (ctrl.pressed(`slot${i + 1}`)) this.selectSlot(i);
      const step = (ctrl.pressed('nextSlot') ? 1 : 0) - (ctrl.pressed('prevSlot') ? 1 : 0); // LB / RB on a controller
      if (step) this.selectSlot((this.activeSlot + step + 5) % 5);
      if (ctrl.pressed('menu')) this.scene.launch('Pause', { from: 'Cafe' });
    }
    this.saveT += s; if (this.saveT > 5) { this.saveT = 0; Save.write(); }
  }
}
