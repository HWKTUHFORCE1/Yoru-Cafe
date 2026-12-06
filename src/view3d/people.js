// People, drawn the same way in every area: walk animation, turning and held items.
import { M4 } from './renderer.js';
import { DRINK_BY_ID, PASTRY_BY_ID, BOBAS } from '../data/recipes.js';

export const FACING = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class People {
  constructor(R, actors) { this.R = R; this.actors = actors; this.anim = new Map(); this.tick = 0; }

  begin() { this.tick++; }
  end() { for (const [k, a] of this.anim) if (a.seen !== this.tick) this.anim.delete(k); }

  // walking state for a moving thing, from how far it moved since last frame
  motion(key, x, z, dt) {
    let a = this.anim.get(key);
    if (!a) { a = { x, z, phase: 0, amp: 0, facing: null }; this.anim.set(key, a); }
    const k = 1 - Math.exp(-dt * 16);
    if (Math.hypot(x - a.x, z - a.z) > 60) { a.x = x; a.z = z; }
    const ox = a.x, oz = a.z; a.x += (x - a.x) * k; a.z += (z - a.z) * k;
    const d = Math.hypot(a.x - ox, a.z - oz), speed = d / Math.max(dt, 0.001);
    a.amp += ((speed > 4 ? 1 : 0) - a.amp) * Math.min(1, dt * 10); a.phase += d * 0.2;
    a.dx = a.x - ox; a.dz = a.z - oz; a.speed = speed; a.seen = this.tick;
    return a;
  }
  turn(a, target, dt) { if (a.facing === null) a.facing = target; else a.facing = wrapAngle(a.facing + wrapAngle(target - a.facing) * Math.min(1, dt * 11)); return a.facing; }

  shadow(x, z, radius) { this.R.queueShadow(x, z, radius); }

  draw(set, x, z, facing, phase, amp, sitHeight, scale = 0.9) {
    const R = this.R, sit = sitHeight !== undefined;
    const was = R.character; R.character = true;
    const lift = sit ? sitHeight - 15 : Math.abs(Math.sin(phase)) * 1.2 * amp;
    const root = M4.model(x, lift * scale, z, facing, scale);
    // limb: translate to joint, then swing about local X
    const limb = (mesh, jx, jy, angle) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      R.draw(mesh, M4.mul(root, new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, jx, jy, 0, 1])));
    };
    const swing = Math.sin(phase) * 0.62 * amp;
    limb(set.leg, -3.2, 17, sit ? 1.5 : swing); limb(set.leg, 3.2, 17, sit ? 1.5 : -swing);
    limb(set.arm, -9, 33, sit ? 0.55 : -swing * 0.8); limb(set.arm, 9, 33, sit ? 0.55 : swing * 0.8);
    R.draw(set.torso, root);
    R.draw(set.head, M4.mul(root, M4.model(0, 37, 0)));
    R.character = was;
    this.shadow(x, z, 10 * scale);
  }

  itemMesh(item) {
    const A = this.actors;
    if (item.type === 'box') return A.box;
    if (item.type === 'drink') { const boba = BOBAS.find((b) => b.id === item.id); return A.cup((boba || DRINK_BY_ID[item.id])?.color || '#6a4030', !!boba); }
    const col = PASTRY_BY_ID[item.id]?.color || '#e0a24c';
    return item.type === 'tray' ? A.tray(col, !!item.baked) : A.pastry(col);
  }

  // other players: list of { id, name, x, y, dir, carry }
  others(list, dt, scale = 0.9) {
    const k = scale / 0.9;
    return list.map((r) => {
      const a = this.motion(`net:${r.id}`, r.x, r.y, dt);
      const f = this.turn(a, a.speed > 12 ? Math.atan2(a.dx, -a.dz) : FACING[r.dir || 'down'], dt);
      this.draw(this.actors.people.player, a.x, a.z - 4, f, a.phase, a.amp, undefined, scale);
      if (r.carry) {
        const m = r.carry === 'box' ? this.actors.box : r.carry === 'drink' ? this.actors.cup('#6a4030') : r.carry === 'tray' ? this.actors.tray('#e0a24c', true) : this.actors.pastry('#e0a24c');
        this.R.draw(m, M4.model(a.x + Math.sin(f) * 10 * k, 20 * k, a.z - 4 - Math.cos(f) * 10 * k, f, k));
      }
      return { name: r.name, x: a.x, z: a.z - 4 };
    });
  }
}
