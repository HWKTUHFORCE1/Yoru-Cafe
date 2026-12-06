import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Controls from '../core/Controls.js';
import FullWeather from '../systems/FullWeather.js';
import Lighting from '../systems/Lighting.js';
import { Multiplayer } from '../core/Multiplayer.js';
import { tickSeason } from '../systems/SeasonClock.js';
import { Audio } from '../core/Audio.js';
import { Save } from '../core/SaveManager.js';
import { CJK } from '../ui/ui.js';
import { View3D } from '../view3d/View3D.js';
import { Presence } from '../core/Presence.js';
import Rail, { TRACK_Y, CAR } from '../core/Rail.js';
import { depthOf } from '../core/Buildings.js';
import { onViewMode, setBody, unstick, YAW_FOR_DIR } from '../core/viewMode.js';

// which way you face on arrival: along the street or trail
const ARRIVE_YAW = { cafe: Math.PI / 2, town: Math.PI / 2, train: -Math.PI * 0.72 }; // stepping off, the train is behind you to the left

export default class OutdoorScene extends Phaser.Scene {
  constructor(key) { super(key); this.skey = key; }

  create() {
    this.def = this.mapDef(); this.controls = new Controls(this); this.solids = []; this.only3d = []; this.spots = []; this.seasonal = []; this.puddles = []; this.neon = []; this.modal = false; this.others = new Map();
    this.physics.world.setBounds(8, 44, 944, 440); this.cameras.main.setBounds(0, 0, 960, 500);
    const s = Save.data.season;
    this.seasonal.push({ img: this.add.tileSprite(0, 0, 960, 500, `${this.def.ground}_${s}`).setOrigin(0).setDepth(0), base: this.def.ground });
    this.def.paths.forEach((p) => this.seasonal.push({ img: this.add.tileSprite(p.x, p.y, p.w, p.h, `${p.tile}_${s}`).setOrigin(0).setDepth(0.1), base: p.tile }));
    if (this.def.skyline) { this.add.image(0, 0, 'skyline').setOrigin(0).setDepth(0.2); this.add.image(640, 0, 'skyline').setOrigin(0).setDepth(0.2); }
    this.def.puddles.forEach(([x, y]) => this.puddles.push(this.add.image(x, y, 'puddle').setOrigin(0.5, 1).setDepth(0.3)));
    this.def.buildings.forEach((b) => {
      const img = this.add.image(b.x, b.y, `${b.key}_${s}`).setOrigin(0.5, 1).setDepth(b.y); this.seasonal.push({ img, base: b.key });
      this.addSolid(b.x - (img.width - 6) / 2, b.y - 24, img.width - 6, 24);
      this.add.text(b.x, b.y - img.height - 4, b.name, { fontFamily: 'monospace', fontSize: '8px', color: b.color || '#ffd98a', backgroundColor: '#2a1a10', padding: { x: 3, y: 1 } }).setOrigin(0.5, 1).setDepth(b.y + 1);
      this.add.text(b.x, b.y - img.height - 16, b.jp, { fontFamily: CJK, fontSize: '10px', color: b.color || '#ffd98a', stroke: '#24150f', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(b.y + 1);
      this.spots.push({ x: b.x, y: b.y + 8, label: b.label, act: b.act, focus: [b.x, 22, b.y + 1], reach: 52 });
      this.def.glows.push([b.x, b.y - 30, 1.1, 0.45]);
    });
    this.def.decor.forEach((d) => {
      const key = d.seasonal ? `${d.key}_${s}` : d.key;
      const img = this.add.image(d.x, d.y, key).setOrigin(0.5, 1).setDepth(d.y); if (d.seasonal) this.seasonal.push({ img, base: d.key });
      if (d.solid) this.addSolid(d.x - d.solid[0] / 2, d.y - d.solid[1], d.solid[0], d.solid[1]);
      if (d.key === 'lamp_post') this.def.glows.push([d.x, d.y - 36, 0.9, 0.7]);
    });
    // the station: a train that comes and goes, and a line you cannot walk onto
    this.rail = this.def.station ? new Rail(this.def.station) : null; this.riding = false;
    if (this.rail) { this.addSolid(0, TRACK_Y - 17, 960, 60); this.buildLine2D(); }
    this.has3d = View3D.attach(this, 'outdoor', ARRIVE_YAW[Save.data.arrive] ?? Math.PI / 2); // false: stay 2D
    this.view3d = this.has3d && View3D.three;
    const sp = this.spawnPoint();
    this.player = new Player(this, sp.x, sp.y); this.solids.forEach((z) => this.physics.add.collider(this.player, z)); this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    // in 3D the buildings reach back from their fronts
    this.def.buildings.forEach((b) => {
      const w = this.textures.get(`${b.key}_spring`).getSourceImage().width, deep = depthOf(b.key);
      this.addSolid3D(b.x - (w - 6) / 2, b.y - deep, w - 6, deep - 24);
    });
    this.setViewMode();
    this.events.once('shutdown', () => View3D.detach(this));
    // these draw the 2D view; in 3D, weather and lighting are done by shaders
    this.weather = new FullWeather(this, 960, 500);
    this.lighting = new Lighting(this, 960, 500);
    this.def.glows.forEach(([x, y, sc, st, tint]) => { const g = this.lighting.addGlow(x, y, sc, st); if (tint) this.neon.push([g, tint]); });
    this.prompt = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '8px', color: '#fff4c8', backgroundColor: '#2a1a10', padding: { x: 3, y: 1 } }).setOrigin(0.5, 1).setDepth(9500).setVisible(false);
    const onClosed = () => { this.modal = this.riding; this.controls.sync(); }; // swallow the press that closed the menu
    this.game.events.on('modal-closed', onClosed); this.events.once('shutdown', () => this.game.events.off('modal-closed', onClosed));
    this.events.on('wake', this.onWake, this);
    onViewMode(this, () => this.switchView());
    this.applySeason(Save.data.season, true);
    if (this.rail && Save.data.arrive === 'train') this.rail.alight();
    this.time.delayedCall(500, () => this.game.events.emit('toast', this.def.welcome));
  }

  // other players in the 2D view (first person draws them itself)
  drawOthers() {
    this.others ||= new Map();
    const here = Presence.in(this.skey), ids = new Set(here.map((p) => p.id));
    here.forEach((p) => {
      let o = this.others.get(p.id);
      if (!o) { o = { sp: this.add.sprite(p.x, p.y, 'player', 'down_0').setOrigin(0.5, 1), tag: this.add.text(p.x, p.y - 30, p.name, { fontFamily: 'monospace', fontSize: '7px', color: '#d7f2ff', backgroundColor: '#182532' }).setOrigin(0.5).setDepth(9400) }; this.others.set(p.id, o); }
      o.sp.setPosition(p.x, p.y).setDepth(p.y).setFrame(`${p.dir}_0`); o.tag.setPosition(p.x, p.y - 30).setText(p.name);
    });
    for (const [id, o] of this.others) if (!ids.has(id)) { o.sp.destroy(); o.tag.destroy(); this.others.delete(id); }
  }
  // in first person, arrive a few steps clear of any wall instead of nose to nose with it
  spawnPoint() {
    const sp = this.def.spawns[Save.data.arrive] || this.def.spawn;
    if (!this.view3d) return sp;
    const wall = this.def.buildings.find((b) => Math.abs(sp.x - b.x) < 60 && sp.y > b.y && sp.y < b.y + 30);
    return wall ? { x: sp.x, y: wall.y + 30 } : sp;
  }
  addSolid(x, y, w, h) { const z = this.add.zone(x + w / 2, y + h / 2, w, h); this.physics.add.existing(z, true); this.solids.push(z); return z; }
  // a wall for something that only has its full size in first person
  addSolid3D(x, y, w, h) {
    const z = this.addSolid(x, y, w, h); this.only3d.push(z); this.physics.add.collider(this.player, z);
    this.setWall(z, this.view3d);
  }
  setWall(z, on) { z.off = !on; if (z.body) z.body.enable = on; }
  setViewMode() {
    this.view3d = this.has3d && View3D.three;
    this.cameras.main.setVisible(!this.view3d); // in 3D the scene still runs, View3D draws it
    setBody(this.player, this.view3d); this.player.speed = this.view3d ? 82 : 96;
    this.only3d.forEach((z) => this.setWall(z, this.view3d));
  }
  switchView() {
    this.setViewMode(); unstick(this, this.view3d, { x: 8, y: 44, w: 944, h: 440 });
    if (this.view3d) View3D.face(YAW_FOR_DIR[this.player.dir] ?? 0); else this.cameras.main.centerOn(this.player.x, this.player.y);
  }
  onWake() {
    this.modal = false; this.riding = false; this.controls.sync(); if (this.rail && Save.data.arrive === 'train') this.rail.alight(); const sp = this.spawnPoint(); this.player.setPosition(sp.x, sp.y);
    if (this.view3d) View3D.face(ARRIVE_YAW[Save.data.arrive] ?? Math.PI / 2);
    if (this.weather.season !== Save.data.season) this.applySeason(Save.data.season, true); else Audio.setSeason(Save.data.season);
    this.game.events.emit('toast', this.def.welcome);
  }
  applySeason(season, silent) {
    this.seasonal.forEach(({ img, base }) => img.setTexture(`${base}_${season}`));
    this.puddles.forEach((p) => p.setVisible(season === 'spring'));
    this.seasonPending = false; this.weather.setSeason(season); this.lighting.setSeason(season); Audio.setSeason(season); Save.data.season = season; Save.write();
    if (this.def.bright) this.lighting.overlay.setFillStyle(season === 'spring' ? 0xb0a8d0 : 0xbcb0b4);
    this.neon.forEach(([g, t]) => g.setTint(t));
    this.game.events.emit('season-changed', season);
    if (!silent) this.game.events.emit('toast', season === 'spring' ? 'It starts to rain...' : 'Snow begins to fall...');
  }
  changeSeason(next) { if (this.view3d) { View3D.fadeSeason(() => this.applySeason(next)); return; } const cam = this.cameras.main; cam.fadeOut(500, 10, 8, 20); cam.once('camerafadeoutcomplete', () => { this.applySeason(next); cam.fadeIn(700, 10, 8, 20); }); }
  openModal(name, data) { this.modal = true; this.scene.launch(name, data); }
  shop(id) { if (!this.modal) this.openModal('Shop', { shop: id }); }
  travel(to, arrive, fare) {
    const D = Save.data;
    if (this.riding) return;
    if (D.money < fare) { this.game.events.emit('toast', 'You cannot afford the fare.'); return; }
    D.money -= fare;
    if (arrive !== 'train' || !this.rail) { D.arrive = arrive; Save.write(); this.scene.sleep(); this.scene.run(to); return; }
    // wait on the platform while the train pulls in, then get on
    Save.write(); this.riding = true; this.modal = true; this.player.momentum.set(0, 0);
    this.game.events.emit('toast', 'Here comes your train...'); Audio.chime();
    this.rail.board(() => { D.arrive = arrive; Save.write(); this.scene.sleep(); this.scene.launch('Ride', { from: this.skey, to }); });
  }
  // the 2D rails and platform
  buildLine2D() {
    const g = this.add.graphics().setDepth(0.4), x0 = this.def.station - 168, y = TRACK_Y;
    g.fillStyle(0x4a4448, 1).fillRect(0, y - 15, 960, 30);
    for (let x = 4; x < 960; x += 13) g.fillStyle(0x4a3226, 1).fillRect(x, y - 11, 5, 22);
    g.fillStyle(0x9aa0b4, 1).fillRect(0, y - 8, 960, 2).fillRect(0, y + 6, 960, 2);
    g.fillStyle(0x8a8478, 1).fillRect(x0, y - 36, 336, 20); g.fillStyle(0xffd24a, 1).fillRect(x0, y - 19, 336, 2);
    this.trainG = this.add.graphics().setDepth(y + 20);
  }
  drawTrain2D() {
    const g = this.trainG, r = this.rail; g.clear(); if (!r.visible) return;
    for (let i = 0; i < CAR.count; i++) {
      const x = Math.round(r.x + (i - 1) * (CAR.length + CAR.gap) - CAR.length / 2), y = TRACK_Y - 20;
      g.fillStyle(0x1c1a22, 1).fillRect(x + 6, y + 28, CAR.length - 12, 6);
      g.fillStyle(0x2f5d54, 1).fillRect(x, y, CAR.length, 28); g.fillStyle(0x3a4450, 1).fillRect(x + 3, y - 4, CAR.length - 6, 5);
      g.fillStyle(0xe8d9b0, 1).fillRect(x, y + 18, CAR.length, 2);
      [4, 34, 49, 78].forEach((dx) => g.fillStyle(0xffd98a, 1).fillRect(x + dx, y + 6, 10, 9));
      [22, 70].forEach((dx) => {
        g.fillStyle(0xffb866, 1).fillRect(x + dx - 7, y + 3, 14, 23);
        const slide = r.door * 6; g.fillStyle(0x3c7568, 1).fillRect(x + dx - 7 - slide, y + 3, 7, 23).fillRect(x + dx + slide, y + 3, 7, 23);
      });
      if (i < CAR.count - 1) g.fillStyle(0x1c1a22, 1).fillRect(x + CAR.length, y + 4, CAR.gap, 20); else g.fillStyle(0xff5a5a, 1).fillRect(x + CAR.length - 3, y + 21, 3, 3);
      if (i === 0) g.fillStyle(0xfff6d8, 1).fillRect(x, y + 21, 4, 4);
    }
  }
  update(time, dt) {
    const c = this.controls; c.update();
    this.player.update(this.view3d ? View3D.controls(c, dt / 1000) : c, this.modal);
    if (!this.view3d) { this.weather.update(dt); this.lighting.update(time); }
    if (this.rail) {
      this.rail.update(Math.min(0.1, dt / 1000));
      if (this.view3d && this.riding) View3D.turnToward(Math.PI * (this.rail.x > this.player.x + 90 ? 0.75 : 1), -0.03, dt / 1000);
      if (!this.view3d) this.drawTrain2D();
      if (!this.sys.isActive()) return; // you boarded during this update
    }
    if (this.view3d) this.player.dir = View3D.facingDir();
    Presence.send(this.skey, dt / 1000, this.player, null);
    if (!this.view3d) this.drawOthers();
    const nxt = Multiplayer.roomId && !Multiplayer.isHost ? null : tickSeason(dt / 1000); if (nxt) this.changeSeason(nxt);
    else if (Multiplayer.roomId && this.weather.season !== Save.data.season && !this.seasonPending) { this.seasonPending = true; this.changeSeason(Save.data.season); }
    let best = null, bd = 26; const px = this.player.x, py = this.player.y - 6;
    if (!this.modal) {
      if (this.view3d) {
        this.spots.forEach((o) => { if (!o.focus) { o.focus = [o.x, 20, o.y - 8]; o.reach = 46; } });
        best = View3D.pick(this.spots, this);
      } else this.spots.forEach((o) => { const d = Phaser.Math.Distance.Between(px, py, o.x, o.y); if (d < bd) { bd = d; best = o; } });
    }
    if (this.view3d) View3D.target = best;
    const clicked = this.view3d && View3D.consumeClick();
    this.prompt.setVisible(!!best);
    if (best) { this.prompt.setPosition(best.x, best.y - 16).setText(`[${c.usingPad ? 'A' : c.usingTouch ? 'ACT' : 'E'}] ${best.label}`); if (c.pressed('act') || clicked) best.act(); }
    if (!this.modal && c.pressed('menu')) this.scene.launch('Pause', { from: this.skey });
  }
}
