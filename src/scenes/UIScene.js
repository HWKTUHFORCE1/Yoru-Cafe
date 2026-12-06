import Phaser from 'phaser';
import { Save } from '../core/SaveManager.js';
import { panel, txt, CJK } from '../ui/ui.js';
import { Multiplayer } from '../core/Multiplayer.js';
import { RoomSync } from '../core/RoomSync.js';
import { View3D } from '../view3d/View3D.js';
import Controls from '../core/Controls.js';
import { input } from '../core/Input.js';
import { ask, notify } from '../ui/dialog.js';
import { touch } from '../ui/touch.js';

const yen = '\u00a5';

export default class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }
  create() {
    panel(this, 4, 4, 150, 54).setDepth(1);
    txt(this, 12, 10, 'YORU CAFE', { size: 9, color: '#ffd98a' }).setDepth(2);
    this.add.text(146, 9, '夜カフェ', { fontFamily: CJK, fontSize: '9px', color: '#c9a060' }).setOrigin(1, 0).setDepth(2);
    this.l1 = txt(this, 12, 22, '', { size: 8 }).setDepth(2);
    this.l2 = txt(this, 12, 33, '', { size: 8, color: '#9be08a' }).setDepth(2);
    this.clockT = txt(this, 168, 10, '', { size: 8, color: '#ffd98a' }).setDepth(3);
    this.inventoryT = txt(this, 320, 346, '', { size: 7, color: '#fff4c8', origin: 0.5, originY: 1 }).setDepth(3);
    this.bar = this.add.graphics().setDepth(2);
    panel(this, 540, 4, 96, 24).setDepth(1);
    this.wx = txt(this, 548, 11, '', { size: 9 }).setDepth(2);
    this.wk = this.add.text(628, 7, '', { fontFamily: CJK, fontSize: '14px', color: '#ffd98a' }).setOrigin(1, 0).setDepth(2);
    this.hold = txt(this, 320, 6, '', { size: 8, origin: 0.5, originY: 0, color: '#fff4c8' }).setDepth(2);
    this.guideT = this.add.text(320, 76, '', { fontFamily: 'monospace', fontSize: '7px', color: '#ffe9b0', backgroundColor: '#2a1a10', padding: { x: 5, y: 2 }, align: 'center', wordWrap: { width: 470 } }).setOrigin(0.5, 1).setDepth(3).setVisible(false);
    this.hint = txt(this, 320, 46, '', { size: 7, color: '#c9a060', origin: 0.5, originY: 0 }).setDepth(2);
    this.toast = this.add.text(320, 112, '', { fontFamily: 'monospace', fontSize: '9px', color: '#fff4c8', backgroundColor: '#5a2f1c', padding: { x: 6, y: 3 }, align: 'center', wordWrap: { width: 460 } }).setOrigin(0.5).setAlpha(0).setDepth(5);
    const t = (m) => this.showToast(m); this.game.events.on('toast', t);
    this.events.once('shutdown', () => this.game.events.off('toast', t));
    this.cur = 'Cafe'; this.lastGuide = '';
    this.roomHint = txt(this, 320, 20, '', { size: 7, color: '#d7f2ff', origin: 0.5 }); this.roomHint.setDepth(25);
    this.chatText = this.add.text(398, 38, '', { fontFamily: 'monospace', fontSize: '7px', color: '#fff4c8', backgroundColor: '#24150f', padding: { x: 4, y: 3 }, wordWrap: { width: 230 }, lineSpacing: 2 }).setDepth(25).setScrollFactor(0);
    this.chatLines = [];
    this.chatOff = Multiplayer.on('chatMessage', (m) => { this.chatLines.push(`${m.name}: ${m.message}`); this.chatLines = this.chatLines.slice(-3); this.chatText.setText(this.chatLines.join('\n')); });
    // A plain window listener, so T works even when Phaser's keyboard has been switched off or already used the key.
    this.onChatKey = (e) => {
      if (e.code !== 'KeyT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (input.dialogOpen || !this.scene.isActive() || this.scene.isActive('Pause')) return;
      e.preventDefault(); this.openChat();
    };
    window.addEventListener('keydown', this.onChatKey, true);
    this.createChatInput();
    this.events.once('shutdown', () => { window.removeEventListener('keydown', this.onChatKey, true); this.chatOff?.(); this.chatInput?.remove(); });
    const lost = Multiplayer.on('disconnected', (m) => this.lostRoom(m));
    const sync = RoomSync.onChange((what) => {
      if (what.joined) this.showToast("You're in! This is the host's café. Yours is saved for later.");
      if (what.timeout) this.showToast("The host's café hasn't arrived. Everyone in the room needs this version of the game.");
    });
    this.events.once('shutdown', () => { lost(); sync(); });
    // controller and touch controls
    this.ctrl = new Controls(this);
    touch.onChat = () => this.openChat();
    this.events.once('shutdown', () => { touch.onChat = null; touch.set('none'); });
  }
  lostRoom({ inRoom } = {}) {
    if (!inRoom) return;
    if (!Save.guest) { this.showToast("Lost the connection to your room. You're still in your café."); return; }
    // a visitor has nothing to keep playing: go home, with your own café as you left it
    ['Pause', 'Shop', 'List', 'Craft', 'Ride', 'Cafe', 'Town', 'City', 'Bamboo'].forEach((k) => this.scene.stop(k));
    this.scene.start('Title');
    notify('Lost the connection to the room. Your own café is just as you left it.');
  }
  // tells the on-screen buttons what is on screen
  touchButtons(area) {
    const open = (k) => this.scene.isActive(k);
    let context = 'none', slots = null, slot = 0;
    if (open('Pause') || open('List') || open('Shop')) context = 'menu';
    else if (open('Craft')) context = this.scene.get('Craft').phase === 'select' ? 'menu' : 'craft';
    else if (open('Ride')) context = 'ride';
    else if (area && !this.scene.get(area).modal) {
      context = 'play';
      if (area === 'Cafe') { const c = this.scene.get('Cafe'); slots = (c.inventorySlots || []).map((v) => (v ? (v.name || 'Item').slice(0, 7) : '')); slot = c.activeSlot; }
    }
    touch.set(context, { chat: !!Multiplayer.roomId, slots, slot });
  }
  createChatInput() {
    const el = document.createElement('input'); el.type = 'text'; el.maxLength = 240; el.placeholder = 'Type a message and press Enter';
    Object.assign(el.style, { position: 'fixed', left: '50%', bottom: '26px', transform: 'translateX(-50%)', width: 'min(420px, 80vw)', padding: '10px 12px', border: '2px solid #d9b98a', borderRadius: '5px', background: '#24150f', color: '#fff4c8', font: '14px monospace', zIndex: '10000', display: 'none', outline: 'none' });
    // belt and braces: a lone t that arrives in the instant after the box opened is the hotkey, not a message
    el.addEventListener('beforeinput', (e) => { if (e.data && /^[tT]$/.test(e.data) && !el.value && performance.now() - (this.chatOpenedAt || 0) < 250) e.preventDefault(); });
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { Multiplayer.sendChat(el.value); el.value = ''; this.closeChat(); }
      if (e.key === 'Escape') this.closeChat();
    });
    document.body.appendChild(el); this.chatInput = el;
  }
  openChat() {
    if (!Multiplayer.roomId) { this.showToast('Chat works in an online room. Make or join one from the title screen.'); return; }
    if (!this.chatInput) return;
    if (input.device !== 'kb') { // a pop-up with ready-made lines, and a keyboard to go with it
      if (input.dialogOpen) return;
      ask('Say something to the room:', '', { maxLength: 240, quick: ['Hello!', 'Thank you!', 'On my way', 'Need help here', 'Come to the cafe', 'See you!'] })
        .then((message) => { if (message?.trim()) Multiplayer.sendChat(message); });
      return;
    }
    const el = this.chatInput;
    if (el.style.display === 'block') { if (document.activeElement !== el) el.focus(); return; }
    // The T that opened the box is still going down. Focus a moment later so it does not land in the text.
    el.value = ''; el.style.display = 'block'; this.chatOpenedAt = performance.now();
    try { document.exitPointerLock?.(); } catch (e) { /* ignore */ }
    el.focus(); // keydown's default was cancelled, so this T cannot be typed
    setTimeout(() => { if (el.style.display === 'block') { if (document.activeElement !== el) el.focus(); el.value = el.value.replace(/^[tT]$/, ''); } }, 40);
  }
  closeChat() { if (this.chatInput) { this.chatInput.style.display = 'none'; this.chatInput.blur(); } }
  showToast(msg) { this.toast.setText(msg).setAlpha(1); this.tweens.killTweensOf(this.toast); this.tweens.add({ targets: this.toast, alpha: 0, delay: 3500, duration: 600 }); }
  update() {
    this.ctrl.update(); if (this.ctrl.pressed('chat')) this.openChat();
    this.roomHint.setText(Multiplayer.roomId ? `ROOM ${Multiplayer.roomId}  ·  ${{ kb: 'T', pad: 'X', touch: 'CHAT button' }[input.device]}: CHAT  ·  ${Multiplayer.playerName}` : '');
    const D = Save.data, act = ['Cafe', 'Town', 'City', 'Bamboo'].find((k) => this.scene.isActive(k)); if (act) this.cur = act;
    this.touchButtons(act);
    const sc = this.scene.get(this.cur), cafe = this.scene.get('Cafe');
    this.l1.setText(`Night ${D.day}   Level ${cafe.customers ? cafe.customers.level() : 1}`);
    this.l2.setText(`Money: ${yen}${D.money}`);
    const gameMinutes = Math.floor(D.nightT * (360 / 420));
    const hour = (18 + Math.floor(gameMinutes / 60)) % 24, minute = gameMinutes % 60;
    this.clockT.setText(`TIME ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    const slots = cafe.inventorySlots || []; this.inventoryT.setVisible(input.device !== 'touch').setText(slots.map((v, i) => `${i + 1}:${v ? (v.name || 'Item').slice(0, 8) : '—'}${cafe.activeSlot === i ? ' ●' : ''}`).join('   '));
    const f = Math.min(1, D.nightT / 420);
    this.bar.clear().fillStyle(0x24150f, 1).fillRect(12, 47, 134, 5).fillStyle(0xe0a040, 1).fillRect(13, 48, Math.round(132 * f), 3);
    this.wx.setText(D.season === 'spring' ? 'Rainy night' : 'Snowy night'); this.wk.setText(D.season === 'spring' ? '桜' : '雪');
    const pad = input.device === 'pad', hands = input.device === 'touch', c = this.cur === 'Cafe' ? cafe.carry : null;
    this.hold.setText(c ? `Holding: ${c.name}${c.stars ? ' ' + '*'.repeat(c.stars) : ''}${c.warm ? ' (warm)' : ''}   [${pad ? 'B' : hands ? 'DROP' : 'Q'}] put down` : '');
    const g = !this.scene.isActive('Ride') && sc.guide ? sc.guide() : ''; if (g !== this.lastGuide) { this.lastGuide = g; this.guideT.setText(g ? `GOAL: ${g}` : '').setVisible(!!g); }
    const first = View3D.ready && View3D.three;
    const cafeHere = this.cur === 'Cafe';
    if (pad) this.hint.setText(`${first ? 'Left stick: move   Right stick: look' : 'Stick: move'}   A: interact${cafeHere ? '   B: put down   LB / RB: item slot' : ''}   START: menu`);
    else if (hands) this.hint.setText(first ? 'Left stick: move   Drag the picture: look   ACT: interact' : 'Left stick: move   ACT: interact');
    else if (first) this.hint.setText(`WASD: move   Mouse / ← →: look   E / click: interact${cafeHere ? '   Q: drop   1–5: items' : ''}   V: 2D   P: menu`);
    else this.hint.setText(`WASD / Arrows: move   E: interact   Q: drop / back   1–5: inventory${View3D.ready ? '   V: 3D' : ''}   Esc: menu`);
  }
}
