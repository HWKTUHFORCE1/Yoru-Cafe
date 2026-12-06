// Keeps one café shared between everyone in a room.
// Players send what *changed* ("300 less money", "this box was picked up") rather than their whole
// save, so one player's copy can never wipe out what another just did. The host's copy is the one a
// newcomer starts from, and the host's season is the room's season. (The customers, and with them the day and the time of
// night, are shared by CafeShare.js.)
// It all travels inside the server's existing 'gameState' message.
import { Multiplayer } from './Multiplayer.js';
import { Save } from './SaveManager.js';

const TICK = 400, GIVE_UP = 10000;
const NUMBERS = ['money', 'served', 'rep', 'earned', 'spent', 'bowl'];
const MAPS = ['stock', 'display']; // item -> count
const WORDS = ['unlocked', 'upgrades']; // lists that only grow
const LISTS = { pending: (e) => e.id, boxes: (e) => e.id, pets: (e) => `${e.kind}:${e.name}` };
const CLOCK = ['season', 'seasonT'];
const NIGHT = ['day', 'nightT']; // only sent to newcomers
const SHARED = [...NUMBERS, ...MAPS, ...WORDS, ...Object.keys(LISTS), 'displayQ', 'furniture'];

const copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const pick = (keys) => Object.fromEntries(keys.map((k) => [k, copy(Save.data[k])]));
const newId = () => Math.random().toString(36).slice(2, 10);

class RoomSyncClass {
  constructor() {
    this.listeners = new Set(); this.timer = null;
    Multiplayer.on('roomJoined', (m) => this.start(!!m.isHost));
    Multiplayer.on('gameState', (m) => this.receive(m.state));
    Multiplayer.on('left', () => this.stop());
    Multiplayer.on('disconnected', () => this.stop());
  }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  changed(what = {}) { this.listeners.forEach((fn) => fn(what)); }

  start(isHost) {
    this.stop();
    this.synced = isHost; this.seq = 0; this.seen = {}; this.waiting = []; this.removed = new Set(); this.since = Date.now(); this.warned = false;
    this.base = null; this.clock = null; // taken on the first tick, once the title screen has settled the save
    this.timer = setInterval(() => this.tick(), TICK);
    if (isHost) this.rebase();
  }
  stop() { clearInterval(this.timer); this.timer = null; this.synced = false; }
  rebase() { this.ensureIds(); this.base = pick(SHARED); }
  ensureIds() { ['pending', 'boxes'].forEach((k) => (Save.data[k] || []).forEach((e) => { if (!e.id) e.id = newId(); })); }
  send(state) { Multiplayer.sendGameState({ v: 2, from: Multiplayer.playerId, ...state }); }

  tick() {
    if (!Multiplayer.roomId) return;
    if (this.synced) { this.flush(); return; }
    this.send({ hello: true }); // ask the host for the café
    if (!this.warned && Date.now() - this.since > GIVE_UP) { this.warned = true; this.changed({ timeout: true }); }
  }

  // what changed here since the last time we looked
  diff() {
    this.ensureIds();
    const D = Save.data, B = this.base, d = {};
    const put = (group, key, value) => { (d[group] ||= {})[key] = value; };
    NUMBERS.forEach((k) => { if ((D[k] || 0) !== (B[k] || 0)) put('num', k, (D[k] || 0) - (B[k] || 0)); });
    MAPS.forEach((m) => new Set([...Object.keys(D[m] || {}), ...Object.keys(B[m] || {})]).forEach((k) => {
      const by = (D[m]?.[k] || 0) - (B[m]?.[k] || 0); if (by) put('num', `${m}.${k}`, by);
    }));
    WORDS.forEach((k) => { const added = (D[k] || []).filter((w) => !(B[k] || []).includes(w)); if (added.length) put('words', k, added); });
    Object.entries(LISTS).forEach(([k, id]) => {
      const now = new Set((D[k] || []).map(id)), before = new Set((B[k] || []).map(id));
      const added = (D[k] || []).filter((e) => !before.has(id(e))), gone = [...before].filter((i) => !now.has(i));
      if (added.length) put('add', k, copy(added));
      if (gone.length) { put('del', k, gone); gone.forEach((i) => this.removed.add(`${k}/${i}`)); }
    });
    Object.entries(D.displayQ || {}).forEach(([k, v]) => { if (B.displayQ?.[k] !== v) put('quality', k, v); });
    if (JSON.stringify(D.furniture) !== JSON.stringify(B.furniture)) d.furniture = copy(D.furniture);
    return Object.keys(d).length ? d : null;
  }

  flush() {
    if (!this.synced || !this.base) return;
    const delta = this.diff();
    let clock = null;
    if (Multiplayer.isHost) { const now = pick(CLOCK), key = JSON.stringify(now); if (key !== this.clock) { this.clock = key; clock = now; } }
    if (!delta && !clock) return;
    this.send({ seq: ++this.seq, delta, clock });
    if (delta) this.base = pick(SHARED);
  }

  apply(d) {
    const D = Save.data;
    Object.entries(d.num || {}).forEach(([path, by]) => {
      const [a, b] = path.split('.');
      if (!(NUMBERS.includes(a) && !b) && !(MAPS.includes(a) && b)) return;
      if (b) { D[a] ||= {}; D[a][b] = (D[a][b] || 0) + by; } else D[a] = (D[a] || 0) + by;
    });
    ['earned', 'spent'].forEach((k) => { if (D[k] < 0) D[k] = 0; }); // two people can close the same night
    WORDS.forEach((k) => (d.words?.[k] || []).forEach((w) => { if (!D[k].includes(w)) D[k].push(w); }));
    Object.entries(LISTS).forEach(([k, id]) => {
      (d.del?.[k] || []).forEach((i) => { this.removed.add(`${k}/${i}`); const at = D[k].findIndex((e) => id(e) === i); if (at >= 0) D[k].splice(at, 1); });
      (d.add?.[k] || []).forEach((e) => {
        // pets can come back under the same name; a delivery or box that was used up cannot
        if (k !== 'pets' && this.removed.has(`${k}/${id(e)}`)) return;
        if (!D[k].some((have) => id(have) === id(e))) D[k].push(copy(e));
      });
    });
    Object.entries(d.quality || {}).forEach(([k, v]) => { (D.displayQ ||= {})[k] = v; });
    if ('furniture' in d) D.furniture = copy(d.furniture);
  }

  receive(s) {
    if (!s || s.v !== 2 || s.from === Multiplayer.playerId || !this.timer) return;
    if (s.hello) {
      if (!Multiplayer.isHost || !this.synced) return;
      this.flush();
      this.send({ welcome: s.from, cafe: pick([...SHARED, ...CLOCK, ...NIGHT]), seen: { ...this.seen, [Multiplayer.playerId]: this.seq } });
      return;
    }
    if (s.cafe) {
      if (this.synced || s.welcome !== Multiplayer.playerId) return;
      [...SHARED, ...CLOCK, ...NIGHT].forEach((k) => { if (s.cafe[k] !== undefined) Save.data[k] = copy(s.cafe[k]); });
      this.seen = { ...s.seen }; this.synced = true; this.rebase();
      // changes that arrived while we waited, minus the ones already in the host's copy
      this.waiting.splice(0).filter((w) => w.seq > (this.seen[w.from] || 0)).forEach((w) => this.take(w));
      Save.write(); this.changed({ joined: true });
      return;
    }
    if (!s.seq) return;
    if (!this.synced) { this.waiting.push(s); return; }
    this.take(s); Save.write(); this.changed();
  }
  take(s) {
    this.flush(); // send our own changes first, so they are not mistaken for part of this one
    if (s.delta) this.apply(s.delta);
    if (s.clock && !Multiplayer.isHost) CLOCK.forEach((k) => { if (s.clock[k] !== undefined) Save.data[k] = s.clock[k]; });
    this.seen[s.from] = s.seq; this.base = pick(SHARED);
  }
}

export const RoomSync = new RoomSyncClass();
