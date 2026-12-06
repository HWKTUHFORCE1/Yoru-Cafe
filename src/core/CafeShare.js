// One set of customers for the whole room.
// One player who is inside the café "runs" it: their game decides who walks in, what they order and
// when the night ends, and sends that to everyone else five times a second. The others draw the same
// customers, and ask the runner when they serve one. The host starts out running it; if the
// runner leaves the café (or their tab goes to sleep), another player in the café carries on from
// exactly where things were.
import { Multiplayer } from './Multiplayer.js';
import { RoomSync } from './RoomSync.js';
import { Save } from './SaveManager.js';

const EVERY = 200, QUIET = 1200, GAP = 900, ASK_TIMEOUT = 3000;

export default class CafeShare {
  constructor(scene) {
    this.s = scene; this.leader = false; this.heard = 0; this.since = 0; this.lastTick = 0; this.sent = 0; this.said = []; this.asking = null; this.n = 0;
    this.off = Multiplayer.on('gameState', (m) => this.receive(m.state));
  }
  destroy() { this.off(); }
  get shared() { return !!Multiplayer.roomId; }
  // true when this game decides what the customers do
  get leading() { return !this.shared || this.leader; }
  send(data) { Multiplayer.sendGameState({ v: 2, from: Multiplayer.playerId, ...data }); }

  // only used when two games claim the café at once: the host wins, otherwise the ids decide
  outranks(host, id) { return host !== Multiplayer.isHost ? host : id < Multiplayer.playerId; }

  // called every frame while you are in the café
  tick(now = performance.now()) {
    if (!this.shared) { this.leader = false; return; }
    // you were away, paused or in a background tab: listen before taking charge again
    if (now - this.lastTick > GAP) { this.leader = false; this.since = now; }
    this.lastTick = now;
    if (!this.leader && RoomSync.synced && now - Math.max(this.heard, this.since) > QUIET + (Multiplayer.isHost ? 0 : 500)) {
      this.leader = true; this.sent = 0;
      this.s.ending = false; // if the last runner left during the closing summary, show it here
    }
    if (this.leader && now - this.sent >= EVERY) this.broadcast(now);
    if (this.asking && now - this.asking.at > ASK_TIMEOUT) { this.asking.item.pending = false; this.asking = null; this.s.toast('No answer. Try serving again.'); }
  }
  broadcast(now = performance.now()) {
    this.sent = now;
    const D = Save.data;
    this.send({ floor: { host: Multiplayer.isHost, day: D.day, nightT: D.nightT, ending: this.s.ending, ...this.s.customers.serialize() }, said: this.said.splice(0) });
  }
  // a message everyone in the café should read
  say(text) { this.s.toast(text); if (this.shared && this.leader) this.said.push(text); }

  receive(m) {
    if (!m || m.v !== 2 || !this.shared || m.from === Multiplayer.playerId) return;
    if (m.floor) {
      if (this.leader) { if (!this.outranks(!!m.floor.host, m.from)) return; this.leader = false; }
      this.heard = performance.now();
      Save.data.day = m.floor.day; Save.data.nightT = m.floor.nightT; this.s.ending = !!m.floor.ending;
      this.s.customers.restore(m.floor);
      if (this.s.scene.isActive()) (m.said || []).forEach((t) => this.s.toast(t));
    } else if (m.serve && this.leader) {
      const c = this.s.customers.list.find((x) => x.id === m.serve.customer && x.state === 'wait');
      const ok = !!(c && c.tryServe(m.serve.item));
      this.send({ answer: { to: m.from, n: m.serve.n, ok } });
      this.broadcast();
    } else if (m.endNight && this.leader) {
      if (!this.s.ending && this.s.scene.isActive()) this.s.endNight();
    } else if (m.answer && m.answer.to === Multiplayer.playerId && this.asking?.n === m.answer.n) {
      const { item } = this.asking; this.asking = null; item.pending = false;
      if (!m.answer.ok) { this.s.toast('Someone else got there first.'); return; }
      const slot = this.s.inventorySlots.indexOf(item); if (slot >= 0) this.s.inventorySlots[slot] = null;
    }
  }

  // serve the held item to a customer
  serve(customer, item) {
    if (this.leading) { if (customer.tryServe(item)) this.s.carry = null; else this.s.toast('They did not order that.'); return; }
    if (this.asking) return;
    if (!customer.wants(item)) { this.s.toast('They did not order that.'); return; }
    item.pending = true; this.asking = { n: ++this.n, item, at: performance.now() };
    this.send({ serve: { customer: customer.id, n: this.n, item: { type: item.type, id: item.id, price: item.price, stars: item.stars, warm: !!item.warm } } });
  }
}
