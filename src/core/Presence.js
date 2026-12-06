// Who else is in the room, and which area each of them is standing in.
// The multiplayer server only passes on x, y, facing and the held item, so the
// area is folded into x. That works with the already deployed server, and an
// older game just sees players in other areas as far off screen.
import { Multiplayer } from './Multiplayer.js';

export const AREAS = ['Cafe', 'Town', 'City', 'Bamboo'];
export const AREA_NAMES = { Cafe: 'Café', Town: 'Town', City: 'City', Bamboo: 'Bamboo Forest' };
const SPAN = 4096, SEND_EVERY = 0.1;
const DIRS = ['up', 'down', 'left', 'right'];

export const encodeX = (area, x) => Math.round(x) + Math.max(0, AREAS.indexOf(area)) * SPAN;

export function decodePosition(pos = {}) {
  const raw = Number(pos.x) || 0, i = Math.max(0, Math.min(AREAS.length - 1, Math.floor((raw + 512) / SPAN)));
  return { area: AREAS[i], x: raw - i * SPAN, y: Number(pos.y) || 0, dir: DIRS.includes(pos.dir) ? pos.dir : 'down', carry: pos.carry || null };
}

class PresenceClass {
  constructor() {
    this.players = new Map(); this.timer = 0;
    Multiplayer.on('roomJoined', (m) => { this.players.clear(); (m.players || []).forEach((p) => this.set(p)); });
    Multiplayer.on('playerJoined', (m) => this.set(m.player));
    Multiplayer.on('playerUpdate', (m) => this.set(m.player));
    Multiplayer.on('playerLeft', (m) => this.players.delete(m.playerId));
    Multiplayer.on('disconnected', () => this.players.clear());
    Multiplayer.on('left', () => this.players.clear());
  }
  set(p) {
    if (!p || !p.id || p.id === Multiplayer.playerId) return;
    const old = this.players.get(p.id);
    this.players.set(p.id, { ...decodePosition(p.position), id: p.id, name: p.name || old?.name || 'Barista' });
  }
  all() { return Multiplayer.roomId ? [...this.players.values()] : []; }
  in(area) { return this.all().filter((p) => p.area === area); }
  // called every frame by whichever area you are in
  send(area, dt, player, carry) {
    if (!Multiplayer.roomId) return;
    this.timer += dt;
    if (this.timer < SEND_EVERY) return;
    this.timer = 0;
    Multiplayer.updatePlayer({ x: encodeX(area, player.x), y: player.y, dir: player.dir, carry });
  }
}

export const Presence = new PresenceClass();
