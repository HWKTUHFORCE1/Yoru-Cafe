import Phaser from 'phaser';
import Controls from '../core/Controls.js';
import { Save } from '../core/SaveManager.js';
import { Menu, txt, CJK } from '../ui/ui.js';
import { Multiplayer } from '../core/Multiplayer.js';
import { ask, choose, notify } from '../ui/dialog.js';
import { input, MODE_NAMES } from '../core/Input.js';
import { touch } from '../ui/touch.js';
import { View3D } from '../view3d/View3D.js';

export default class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    // whatever brought us here, the title screen is never in a room
    Multiplayer.leave(); Save.endGuest();
    this.session = (this.session || 0) + 1; this.events.once('shutdown', () => { this.session++; this.busy = false; });
    Save.load(); this.ctrl = new Controls(this); this.busy = false;
    const winter = Math.random() < 0.5;
    this.titleSeason = winter ? 'winter' : 'spring';
    const has3d = View3D.attach(this, 'title'), three = has3d && View3D.three; // the 3D café drifts by behind the menu
    this.events.once('shutdown', () => View3D.detach(this));
    if (!three) this.add.image(320, 120, winter ? 'out_winter' : 'out_spring').setScale(11.5, 8.6);
    this.add.rectangle(0, 0, 640, 360, 0x0d0b14, three ? 0.5 : 0.55).setOrigin(0);
    this.parts = [];
    for (let i = 0; i < (three ? 0 : 40); i++) this.parts.push(this.add.image(Phaser.Math.Between(0, 640), Phaser.Math.Between(0, 360), winter ? 'flake' : 'drop').setAlpha(0.8).setData('v', Phaser.Math.Between(40, 120)));
    this.winter = winter;
    this.add.text(320, 52, '夜カフェ', { fontFamily: CJK, fontSize: '44px', color: '#ffd98a', stroke: '#24150f', strokeThickness: 5 }).setOrigin(0.5);
    txt(this, 320, 100, 'YORU CAFE', { size: 20, color: '#f1e2c0', origin: 0.5 });
    txt(this, 320, 124, 'A cozy night-time kissaten', { size: 9, color: '#c9a060', origin: 0.5 });
    this.add.text(320, 140, 'いらっしゃいませ', { fontFamily: CJK, fontSize: '11px', color: '#e0a070' }).setOrigin(0.5);
    if (!three) this.add.image(120, 330, 'cat3').setScale(3).setOrigin(0.5, 1);
    const has = Save.hasSave();
    // two columns: on a controller or keyboard, left and right move between them
    const focus = (menu) => { this.menus.forEach((m) => { if (m.active !== (m === menu)) { m.active = m === menu; m.draw(); } }); };
    this.menu = new Menu(this, this.ctrl, 190, 186, [
      { label: 'Continue', jp: '続ける', disabled: !has, fn: () => this.go(false) },
      { label: 'New Game', jp: '新規', fn: () => this.go(true) },
      { label: `View: ${three ? '3D' : '2D'}`, disabled: !has3d, fn: () => { if (View3D.toggleMode()) this.scene.restart(); } },
      { label: `Input: ${MODE_NAMES[input.choice]}`, fn: () => { input.nextMode(); this.menu.items[3].label = `Input: ${MODE_NAMES[input.choice]}`; this.menu.draw(); } },
      { label: 'Quit', jp: '終了', fn: () => { try { window.close(); } catch (e) { /* ignore */ } } }
    ], { center: true, size: 12, gap: 25, onHover: focus });
    if (!has) { this.menu.idx = 1; this.menu.draw(); }
    this.onlineTitle = txt(this, 476, 180, 'ONLINE CO-OP', { size: 11, color: '#ffd98a', origin: 0.5 });
    this.online_ = new Menu(this, this.ctrl, 476, 197, [
      { label: 'Create public room', fn: () => this.createOnlineRoom(true) },
      { label: 'Create private room', fn: () => this.createOnlineRoom(false) },
      { label: 'Join with room code', fn: () => this.joinOnlineRoom() },
      { label: 'Browse public rooms', fn: () => this.browseRooms() },
      { label: `Name: ${Multiplayer.playerName}`, fn: () => this.changePlayerName() }
    ], { center: true, size: 8, gap: 23, active: false, onHover: focus });
    this.menus = [this.menu, this.online_]; this.focusMenu = focus;
    touch.set('none');
    this.hintT = txt(this, 320, 340, '', { size: 8, color: '#a08060', origin: 0.5 });
  }

  async changePlayerName() {
    const value = await ask('Choose your café display name (18 characters max):', Multiplayer.playerName, { maxLength: 18 });
    if (value !== null && this.scene.isActive()) { Multiplayer.setName(value); if (this.online_) { this.online_.items[4].label = `Name: ${Multiplayer.playerName}`; this.online_.draw(); } }
    return value !== null;
  }
  // one online action at a time, with a visible status while the server wakes up
  async online(action) {
    if (this.busy) return;
    this.busy = true;
    const session = this.session, stale = () => session !== this.session; // you started something else meanwhile
    try {
      if (!(await this.changePlayerName()) || stale()) return; // cancelled
      this.onlineTitle.setText('CONNECTING...');
      const slow = setTimeout(() => { if (this.scene.isActive()) this.onlineTitle.setText('WAKING SERVER (~1 min)'); }, 4000);
      try { await Multiplayer.connect(); } finally { clearTimeout(slow); }
      if (stale()) return;
      this.onlineTitle.setText('ONLINE CO-OP');
      const room = await action();
      if (!room) return;
      if (stale()) Multiplayer.leave(); else this.startOnline(room);
    } catch (e) { if (!stale()) { Multiplayer.leave(); await notify(e.message); } } finally { if (!stale()) { this.busy = false; this.onlineTitle.setText('ONLINE CO-OP'); } }
  }
  createOnlineRoom(isPublic) { return this.online(() => Multiplayer.createRoom({ isPublic, maxPlayers: 4 })); }
  joinOnlineRoom() {
    return this.online(async () => { const code = await ask('Enter the room code:'); return code ? Multiplayer.joinRoom(code) : null; });
  }
  browseRooms() {
    return this.online(async () => {
      const result = await Multiplayer.listRooms();
      if (!result.rooms?.length) { await notify('No public rooms are open right now. You can create one and share its code!'); return null; }
      const id = await choose('Public rooms:', result.rooms.map((r) => [`${r.id} — ${r.host} (${r.players}/${r.maxPlayers})`, r.id]));
      return id ? Multiplayer.joinRoom(id) : null;
    });
  }
  startOnline(room) {
    Save.data.started = true; Save.write();
    if (!Multiplayer.isHost) Save.beginGuest(); // visiting: your own café is put away until you leave
    this.session++;
    this.scene.start('Cafe'); this.scene.launch('UI');
    this.time.delayedCall(500, () => this.game.events.emit('toast', `Room ${room.roomId} — share this code with friends!`));
  }
  go(fresh) {
    this.session++; Multiplayer.leave(); // playing alone: abandon anything still connecting
    if (fresh) Save.reset(); Save.data.started = true; Save.write();
    this.scene.start('Cafe'); this.scene.launch('UI');
  }
  update(t, dt) {
    const c = this.ctrl; c.update();
    if (!this.busy && !input.dialogOpen) {
      if (c.pressed('left') || c.pressed('right')) this.focusMenu(this.menus.find((m) => !m.active));
      this.menus.find((m) => m.active).update();
    }
    this.hintT.setText(c.usingPad ? 'D-pad / left stick: choose and switch columns    A: select' : c.usingTouch ? 'Tap a choice' : 'Arrows / WASD: choose and switch columns    E / Space: select');
    this.parts.forEach((p) => { p.y += p.getData('v') * dt / 1000 * (this.winter ? 0.5 : 3); p.x += this.winter ? Math.sin(t / 700 + p.getData('v')) * 0.3 : -0.3; if (p.y > 360) { p.y = -4; p.x = Phaser.Math.Between(0, 640); } });
  }
}
