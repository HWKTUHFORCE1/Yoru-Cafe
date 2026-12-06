import Phaser from 'phaser';
import { Save } from '../core/SaveManager.js';
import { ALL_DRINKS, PASTRIES, isUnlocked } from '../data/recipes.js';

class Customer {
  constructor(mgr, slot, variant, id = Math.random().toString(36).slice(2, 10)) {
    this.id = id; this.m = mgr; this.s = mgr.s; this.L = mgr.L; this.key = `cust${variant}`; this.slot = slot; slot.c = this; this.state = 'enter'; this.dead = false;
    const { door, lane } = this.L;
    this.sp = this.s.add.sprite(door.x, door.y, this.key, 'down_0').setOrigin(0.5, 1).setDepth(door.y);
    this.path = [{ x: door.x, y: lane }, { x: slot.x, y: lane }, { x: slot.x, y: slot.y }];
    const d = Phaser.Utils.Array.GetRandom(ALL_DRINKS.filter(isUnlocked));
    const availablePastries = PASTRIES.filter((p) => (Save.data.display[p.id] || 0) > 0);
    // Give each customer one of three order styles. Pastry orders are only
    // generated when the display case actually has something to sell.
    const orderStyle = availablePastries.length
      ? Phaser.Utils.Array.GetRandom(['drink', 'pastry', 'both'])
      : 'drink';
    this.needs = [];
    if (orderStyle === 'drink' || orderStyle === 'both') {
      this.needs.push({ kind: 'drink', id: d.id, name: d.short || d.name, done: false });
    }
    if (orderStyle === 'pastry' || orderStyle === 'both') {
      const pastry = Phaser.Utils.Array.GetRandom(availablePastries);
      this.needs.push({ kind: 'pastry', id: pastry.id, name: pastry.name, done: false });
    }
    this.maxP = 120 + (Save.data.upgrades.includes('cushions') ? 30 : 0); this.p = this.maxP; this.pay = 0; this.tip = 0; this.bubble = null;
    this.bar = this.s.add.graphics().setDepth(9400); this.seat = null; this.sitT = 0;
  }
  walk(dt) {
    if (!this.path.length) return true;
    const t = this.path[0], dx = t.x - this.sp.x, dy = t.y - this.sp.y, d = Math.hypot(dx, dy), st = 48 * dt;
    if (d <= st) { this.sp.setPosition(t.x, t.y); this.path.shift(); this.sp.setDepth(this.sp.y); return this.path.length === 0; }
    this.sp.x += dx / d * st; this.sp.y += dy / d * st;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    this.sp.anims.play(`${this.key}-walk-${dir}`, true); this.sp.setDepth(this.sp.y); return false;
  }
  idle(dir) { this.sp.anims.stop(); this.sp.setFrame(`${dir}_0`); }
  bubbleText() { return this.needs.map((n) => (n.done ? '[x] ' : '[ ] ') + n.name).join('\n'); }
  showBubble() {
    if (!this.bubble) this.bubble = this.s.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '7px', color: '#2a1a10', backgroundColor: '#e8d3a2', padding: { x: 3, y: 2 } }).setOrigin(0.5, 1).setDepth(9400);
    this.bubble.setText(this.bubbleText()).setPosition(this.sp.x, this.sp.y - 28);
  }
  wants(item) { return this.needs.find((x) => !x.done && x.id === item.id && ((item.type === 'drink' && x.kind === 'drink') || (item.type === 'pastry' && x.kind === 'pastry'))); }
  tryServe(item) {
    const n = this.wants(item);
    if (!n) return false;
    n.done = true; this.pay += Math.round(item.price * (0.85 + 0.1 * item.stars)); if (item.warm) this.tip += 40;
    if (this.needs.every((x) => x.done)) this.finish(); else this.showBubble();
    return true;
  }
  finish() {
    const frac = this.p / this.maxP, D = Save.data;
    const tip = this.tip + Math.round(this.pay * (0.25 + (D.upgrades.includes('sign') ? 0.15 : 0) + this.s.petBonus()) * frac), total = this.pay + tip;
    D.money += total; D.earned += total; D.served++; D.rep++;
    this.m.say(`Paid ${'\u00a5'}${total} (tip ${'\u00a5'}${tip}). Thank you!`);
    if (this.bubble) { this.bubble.destroy(); this.bubble = null; }
    this.bar.clear(); this.slot.c = null;
    const seat = this.m.seats.find((x) => !x.c), { lane } = this.L;
    if (seat) {
      seat.c = this; this.seat = seat;
      this.path = [{ x: this.slot.x, y: lane }, { x: seat.x, y: lane }, { x: seat.x, y: seat.y }];
      this.state = 'toSeat'; this.sitT = Phaser.Math.Between(14, 26);
    } else this.leave(false);
    Save.write();
  }
  leave(angry) {
    this.slot.c = null; if (this.bubble) { this.bubble.destroy(); this.bubble = null; } this.bar.clear();
    if (angry) { Save.data.rep = Math.max(0, Save.data.rep - 1); this.m.say('A customer got tired of waiting and left.'); }
    const { door, lane } = this.L;
    this.path = [{ x: this.slot.x, y: lane }, { x: door.x, y: lane }, { x: door.x, y: door.y }]; this.state = 'leave';
  }
  drawWait() {
    const f = Math.max(0, this.p / this.maxP);
    this.bar.clear().fillStyle(0x24150f, 1).fillRect(this.sp.x - 11, this.sp.y - 25, 22, 4)
      .fillStyle(f > 0.5 ? 0x78b45b : f > 0.25 ? 0xe0b040 : 0xe0453a, 1).fillRect(this.sp.x - 10, this.sp.y - 24, Math.round(20 * f), 2);
    if (this.bubble) this.bubble.setPosition(this.sp.x, this.sp.y - 28);
  }
  settle() { this.idle(this.state === 'sit' && this.seat ? this.seat.face : 'up'); this.sp.setDepth(this.state === 'sit' && this.seat ? this.seat.y + 2 : this.sp.y); }
  // another player runs the café: move smoothly between their updates, but decide nothing
  follow(dt) {
    if (this.state === 'wait') { this.p = Math.max(0, this.p - dt); this.drawWait(); } else if (this.path.length && this.walk(dt)) this.idle('up');
  }
  serialize() {
    return { id: this.id, v: Number(this.key.slice(4)), slot: this.m.slots.indexOf(this.slot), seat: this.seat ? this.m.seats.indexOf(this.seat) : -1, state: this.state,
      x: Math.round(this.sp.x * 10) / 10, y: Math.round(this.sp.y * 10) / 10, path: this.path, needs: this.needs, p: this.p, maxP: this.maxP, pay: this.pay, tip: this.tip, sitT: this.sitT };
  }
  restore(d) {
    const fresh = this.state !== d.state || !this.placed; this.placed = true;
    this.state = d.state; this.path = d.path.map((p) => ({ ...p })); this.needs = d.needs.map((n) => ({ ...n }));
    Object.assign(this, { p: d.p, maxP: d.maxP, pay: d.pay, tip: d.tip, sitT: d.sitT, seat: this.m.seats[d.seat] || null });
    if (fresh || Math.hypot(this.sp.x - d.x, this.sp.y - d.y) > 14) this.sp.setPosition(d.x, d.y);
    if (this.state === 'wait') { this.showBubble(); this.drawWait(); } else {
      if (this.bubble) { this.bubble.destroy(); this.bubble = null; }
      this.bar.clear(); if (!this.path.length) this.settle();
    }
  }
  update(dt) {
    switch (this.state) {
      case 'enter': if (this.walk(dt)) { this.state = 'wait'; this.idle('up'); this.showBubble(); } break;
      case 'wait': {
        this.p -= dt; this.drawWait();
        if (this.p <= 0) this.leave(true); break;
      }
      case 'toSeat': if (this.walk(dt)) { this.state = 'sit'; this.idle(this.seat.face); this.sp.setDepth(this.seat.y + 2); } break;
      case 'sit': this.sitT -= dt; if (this.sitT <= 0) {
        const s = this.seat, { door, lane } = this.L; this.path = [{ x: s.x, y: lane }, { x: door.x, y: lane }, { x: door.x, y: door.y }]; s.c = null; this.state = 'leave';
      } break;
      case 'leave': if (this.walk(dt)) this.destroy(); break;
      default: break;
    }
  }
  destroy() { this.dead = true; this.sp.destroy(); this.bar.destroy(); if (this.bubble) this.bubble.destroy(); if (this.seat?.c === this) this.seat.c = null; if (this.slot.c === this) this.slot.c = null; }
}

export default class Customers {
  constructor(scene, L) {
    this.say = (text) => scene.game.events.emit('toast', text);
    this.s = scene; this.L = L; this.list = []; this.spawnT = 7; this.open = true;
    this.slots = L.slots.map((x) => ({ x, y: L.slotY, c: null })); this.seats = L.seats.map((s) => ({ ...s, c: null }));
  }
  level() { return 1 + Math.floor(Save.data.served / 12); }
  update(dt) {
    if (this.open) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        const slot = this.slots.find((s) => !s.c);
        if (slot) {
          // Customers arrive one at a time, with a fresh randomized gap so
          // the queue builds naturally instead of arriving in fixed waves.
          this.list.push(new Customer(this, slot, Phaser.Math.Between(0, 3)));
          const pace = Math.min(1.65, 1 + (this.level() - 1) * 0.08);
          this.spawnT = Phaser.Math.FloatBetween(7, 18) / pace;
        } else {
          // Keep checking soon while all counter spots are occupied.
          this.spawnT = Phaser.Math.FloatBetween(2, 4);
        }
      }
    }
    this.list.forEach((c) => c.update(dt)); this.list = this.list.filter((c) => !c.dead);
  }
  serialize() { return { open: this.open, spawnT: this.spawnT, list: this.list.filter((c) => !c.dead).map((c) => c.serialize()) }; }
  // make our customers match the ones the runner sent
  restore(data) {
    this.open = data.open; this.spawnT = data.spawnT;
    const next = data.list.map((d) => {
      const c = this.list.find((x) => x.id === d.id && !x.dead) || new Customer(this, { c: null }, d.v, d.id);
      c.slot = this.slots[d.slot] || this.slots[0]; c.restore(d); return c;
    });
    this.list.filter((c) => !next.includes(c)).forEach((c) => c.destroy());
    this.list = next; this.occupy();
  }
  occupy() {
    this.slots.forEach((s) => { s.c = null; }); this.seats.forEach((s) => { s.c = null; });
    this.list.forEach((c) => { if (c.state === 'enter' || c.state === 'wait') c.slot.c = c; if ((c.state === 'toSeat' || c.state === 'sit') && c.seat) c.seat.c = c; });
  }
  follow(dt) { this.list.forEach((c) => c.follow(dt)); }
  waiting() { return this.list.filter((c) => c.state === 'wait'); }
}
