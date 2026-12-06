// Draws the café each frame from CafeScene's live state.
import { M4, MAX_LIGHTS } from './renderer.js';
import { buildCafeModel, CEIL } from './cafeModel.js';
import { animatedMeshes, drawNeko, drawFan, drawPendulum } from './animated.js';
import { Save } from '../core/SaveManager.js';
import { PASTRY_BY_ID } from '../data/recipes.js';
import { People, FACING } from './people.js';

// the light the café's shadows are cast by: from above and a little to the side, like the lamps
const CAFE_SUN = (() => { const v = [0.35, 0.85, 0.4], l = Math.hypot(...v); return v.map((x) => x / l); })();
export class CafeView {
  constructor(R, textures, actors) {
    this.eye = 50; this.far = 1400; this.speed = 96;
    this.R = R; this.actors = actors; this.model = buildCafeModel(R, textures);
    this.people = new People(R, actors); this.anim = animatedMeshes(R); this.dust = []; this.snowAge = 0; this.caseKey = ''; this.caseParts = null;
    for (let i = 0; i < 130; i++) this.dust.push({ x: Math.random() * 640, y: 20 + Math.random() * 100, z: 140 + Math.random() * 220, p: Math.random() * 6.28 });
  }

  lights(t, winter, scene) {
    const flick = (s) => 1 + Math.sin(t * 2.6 + s) * 0.035 + Math.sin(t * 10.3 + s * 3) * 0.018;
    const warm = winter ? [1.0, 0.66, 0.30] : [1.0, 0.72, 0.42];
    const L = [
      [13, 98, 158, 120, warm, 0.85], [247, 98, 160, 125, warm, 0.8], [380, 98, 160, 120, warm, 0.85],
      [150, 100, 250, 190, warm, 0.8], [330, 100, 250, 200, warm, 0.8], [490, 96, 262, 180, warm, 0.85],
      [142, 32, 160, 95, [1, 0.82, 0.48], 0.75], [156, 38, 296, 130, [1, 0.8, 0.46], 0.85],
      [525, 100, 184, 120, [1, 0.78, 0.52], 0.8],
      [433, 100, 156, 70, [1, 0.74, 0.34], 0.55],
      [81, 66, 152, 120, winter ? [0.5, 0.68, 1.0] : [0.55, 0.6, 0.95], 0.55],
      [308, 66, 152, 120, winter ? [0.5, 0.68, 1.0] : [0.55, 0.6, 0.95], 0.55],
      [608, 84, 320, 150, warm, 0.5],
      [300, 96, 342, 165, warm, 0.55], [480, 96, 336, 140, warm, 0.4]
    ];
    const baking = scene.oven.some((o) => o.item);
    L.push([392, 14, 168, baking ? 95 : 55, [1, 0.45, 0.16], baking ? 1.2 : 0.4]);
    const pos = new Float32Array(MAX_LIGHTS * 4), col = new Float32Array(MAX_LIGHTS * 3);
    L.slice(0, MAX_LIGHTS).forEach(([x, y, z, r, c, k], i) => { pos.set([x, y, z, r], i * 4); const f = k * flick(i * 1.7); col.set([c[0] * f, c[1] * f, c[2] * f], i * 3); });
    return { lightPos: pos, lightCol: col, lightCount: Math.min(L.length, MAX_LIGHTS) };
  }

  draw(core, S, v) {
    const R = this.R, M = this.model, A = this.actors, D = Save.data;
    const { t, dt, winter, vp, cam, me, bobY } = v, p = S.player;
    const people = this.people; people.begin();
    this.snowAge = winter ? this.snowAge + dt : 0;

    R.begin({
      time: t, indoor: true, ao: M.ao, aoRect: [0, 138, 640, 226], fogColor: [0.075, 0.05, 0.095], fog: [140, 760, 0.55], ...this.lights(t, winter, S),
      skyAmb: winter ? [0.43, 0.42, 0.50] : [0.43, 0.37, 0.51], groundAmb: winter ? [0.33, 0.25, 0.23] : [0.30, 0.22, 0.25]
    });
    R.drawWindows(vp, cam, M.windows, winter, this.snowAge);
    R.useScene(vp, cam, { id: 'cafe', dir: CAFE_SUN, half: 360, cx: 320, cz: 251, ymax: 130 });
    R.draw(M.mesh); R.draw(M.frames[winter ? 1 : 0]); R.draw(M.seasonKanji[winter ? 1 : 0]);
    if (S.oven.some((o) => o.item)) R.draw(M.ovenGlow);
    if (S.toaster.item) R.draw(M.toasterGlow);

    const caseKey = JSON.stringify(D.display);
    if (caseKey !== this.caseKey) {
      if (this.caseParts) R.free(this.caseParts);
      this.caseKey = caseKey;
      this.caseParts = M.caseMesh(Object.entries(D.display).filter(([id, n]) => n > 0 && PASTRY_BY_ID[id]).map(([id, n]) => ({ color: PASTRY_BY_ID[id].color, count: n })));
    }
    R.draw(this.caseParts);
    R.draw(A.bowl[D.bowl > 0 ? 1 : 0], M4.model(214, 0, 342));
    // a beckoning cat by the register, ceiling fans, and the pendulum under the clock
    drawNeko(R, this.anim, 596, 33, 224, Math.PI, t);
    [[240, 300], [405, 300]].forEach(([x, z]) => drawFan(R, this.anim, x, CEIL - 20, z, t));
    drawPendulum(R, this.anim, 372, 66, 143, t);
    S.floorBoxes.forEach((b) => R.draw(A.box, M4.model(b.entry.x, 0, b.entry.y - 7, ((b.entry.x * 7) % 10) / 30 - 0.15)));

    /* customers */
    S.customers.list.forEach((c) => {
      if (c.dead) return;
      const key = c.sp, a = people.motion(key, c.sp.x, c.sp.y, dt), set = A.people.cust[Number(c.key.slice(4)) || 0];
      if (c.state === 'sit' && c.seat) {
        const cushion = c.seat.y > 315, f = people.turn(a, FACING[c.seat.face], dt);
        people.draw(set, c.seat.x, c.seat.y - 4, f, 0, 0, cushion ? 5 : 15);
        return;
      }
      let target = a.facing ?? Math.PI;
      if (a.speed > 4) target = Math.atan2(a.dx, -a.dz);
      else if (c.state === 'wait') { // waiting guests turn toward you when you are close
        const dx = p.x - a.x, dz = p.y - a.z; target = Math.hypot(dx, dz) < 90 ? Math.atan2(dx, -dz) : 0;
      }
      people.draw(set, a.x, a.z - 4, people.turn(a, target, dt), a.phase, a.amp);
    });

    /* other baristas in the room */
    this.net = people.others([...S.remotePlayers].map(([id, r]) => ({ id, name: r.name, x: r.sprite.x, y: r.sprite.y, dir: r.dir, carry: r.carry })), dt);

    /* pets */
    R.character = true;
    S.pets.forEach((pt) => {
      const a = people.motion(pt, pt.x, pt.y, dt), set = A.pets[pt.k] || A.pets.cat;
      if (a.speed > 3) people.turn(a, Math.atan2(a.dx, -a.dz), dt);
      else { // resting pets look your way when you come close
        const dx = p.x - a.x, dz = p.y - a.z;
        people.turn(a, Math.hypot(dx, dz) < 70 && pt.mode === 'sit' ? Math.atan2(dx, -dz) : a.facing ?? Math.PI, dt);
      }
      const z = a.z - 4;
      people.shadow(a.x, z, 9);
      if (pt.mode === 'walk') {
        const root = M4.model(a.x, 0, z, a.facing);
        R.draw(set.body, root);
        [[-3, -4, 0], [3, -4, Math.PI], [-3, 5, Math.PI], [3, 5, 0]].forEach(([lx, lz, off]) => {
          const ang = Math.sin(t * 11 + off) * 0.5, c = Math.cos(ang), s = Math.sin(ang);
          R.draw(set.leg, M4.mul(root, new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, lx, 4.5, lz, 1])));
        });
      } else {
        const breathe = pt.mode === 'sleep' ? 1 + Math.sin(t * 2) * 0.025 : 1;
        R.draw(pt.mode === 'sleep' ? set.sleep : set.sit, M4.model(a.x, 0, z, a.facing, breathe));
      }
    });
    R.character = false;
    people.end();

    if (core.target && core.playing) {
      const f = core.target.focus, lift = core.target.kind === 'customer' ? 25 : 17;
      R.draw(A.marker, M4.model(f[0], f[1] + lift + Math.sin(t * 5) * 1.5, f[2], t * 2.2, 0.55));
    }

    R.beginBlend(); R.draw(M.mesh, M4.identity(), { blendPass: true }); R.endBlend();
    R.drawShadows(0.55);
    this.drawEffects(core, t, dt, S, winter);

    /* held item, drawn in front of everything */
    const item = S.carry;
    if (item) {
      R.clearDepth(); R.useScene(vp, cam);
      const sway = Math.sin(core.bob * 0.5) * 0.35 * me.amp, big = item.type === 'box' || item.type === 'tray';
      const off = big ? [sway, -9.5 + bobY * 0.2, 19] : [7 + sway, -6.8 + bobY * 0.2, 15];
      const world = (r, u, f) => {
        const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), sp = Math.sin(v.pitch), cp = Math.cos(v.pitch);
        return [cam[0] + cy * r - sy * sp * u + sy * cp * f, cam[1] + cp * u + sp * f, cam[2] + sy * r + cy * sp * u - cy * cp * f];
      };
      const at = world(...off), ex = world(off[0] + 1, off[1], off[2]), ey = world(off[0], off[1] + 1, off[2]), ez = world(off[0], off[1], off[2] - 1);
      const scale = item.type === 'box' ? 0.5 : item.type === 'tray' ? 0.5 : 0.36;
      const axis = (e) => [(e[0] - at[0]) * scale, (e[1] - at[1]) * scale, (e[2] - at[2]) * scale, 0];
      R.draw(people.itemMesh(item), new Float32Array([...axis(ex), ...axis(ey), ...axis(ez), ...at, 1]));
    }

  }

  drawEffects(core, t, dt, S, winter) {
    const parts = core.particles, push = (...a) => parts.push(...a);
    parts.reset();
    // steam rising from cups and machines
    const steam = (x, y, z, count, spread, strength, seed) => {
      for (let i = 0; i < count; i++) {
        const k = (t * 0.32 + i / count + seed) % 1;
        push(x + Math.sin(k * 7 + i * 2.1 + seed * 9) * spread * k, y + k * 19, z + Math.cos(k * 5 + i) * spread * k * 0.6, 2.4 + k * 6.5, [0.9, 0.88, 0.94], Math.sin(k * Math.PI) * strength);
      }
    };
    [[519, 43, 153], [549, 43, 153]].forEach((s, i) => steam(...s, 9, 3, 0.17, i * 0.37));
    [[64, 198], [278, 201], [289, 289], [480, 293]].forEach(([x, z], i) => steam(x, 28, z - 2, 7, 2.2, 0.15, i * 0.23));
    if (S.oven.some((o) => o.item)) steam(392, 37, 150, 10, 5, 0.18, 0.6);
    parts.flush(core.vp, false);
    // dust motes drifting through the lamp light
    this.dust.forEach((d) => {
      d.p += dt * 0.4;
      const x = d.x + Math.sin(d.p) * 8, y = d.y + Math.sin(d.p * 0.7) * 5, z = d.z + Math.cos(d.p * 0.8) * 6;
      push(x, y, z, 1.1, winter ? [1, 0.72, 0.4] : [1, 0.8, 0.58], 0.18 + 0.16 * Math.sin(d.p * 2.3));
    });
    // soft halos around the lamps
    const halo = winter ? [1, 0.55, 0.22] : [1, 0.62, 0.3];
    [[13, 107, 150], [247, 107, 150], [380, 107, 150], [150, 108, 250], [330, 108, 250], [490, 108, 262]].forEach(([x, y, z]) => push(x, y, z, 38, halo, 0.15));
    push(142, 28, 150, 42, [1, 0.8, 0.45], 0.1); push(156, 36, 290, 46, [1, 0.8, 0.45], 0.11);
    // hearts when you pet an animal
    S.pets.forEach((p) => {
      if (p.heartT > 0) { p.heartT -= dt; const k = 1 - p.heartT; for (let i = 0; i < 3; i++) push(p.x + (i - 1) * 5, 20 + k * 18 + i * 2, p.y - 4, 4, [1, 0.35, 0.55], (1 - k) * 0.9); }
    });
    parts.flush(core.vp, true);
  }

  // World labels and order bubbles, in the HUD's 640x360 space.
  labels(core, S) {
    const g = core.ctx, D = Save.data, tag = (...a) => core.tag(...a);
    const bar = (x, y, f, col) => { g.fillStyle = '#24150f'; g.fillRect(x - 12, y, 24, 4); g.fillStyle = col; g.fillRect(x - 11, y + 1, 22 * Math.max(0, Math.min(1, f)), 2); };
    const station = (x, y, z, text, range = 150) => {
      const dist = Math.hypot(x - core.cam[0], z - core.cam[2]); if (dist > range) return;
      const s = core.project(x, y, z); if (!s) return;
      g.globalAlpha = Math.min(1, (range - dist) / 40); tag(s[0], s[1], [text]); g.globalAlpha = 1;
    };
    station(436, 69, 156, 'BOBA TEA'); station(540, 76, 154, 'ESPRESSO'); station(350, 50, 154, 'PREP TABLE');
    station(392, 49, 154, S.ovenText.text || 'OVEN'); station(496, 50, 158, S.toasterText.text || 'TOASTER', 110);
    station(520, 38, 228, S.caseText.text || 'PASTRY CASE'); station(614, 56, 218, 'REGISTER'); station(424, 55, 228, 'STORAGE');
    station(197, 72, 146, 'DOOR: TO TOWN', 170); station(214, 16, 342, S.bowlText.text || 'PET BOWL', 120);

    // farthest first so near bubbles sit on top
    S.customers.list.filter((c) => !c.dead && c.state === 'wait').map((c) => ({ c, s: core.project(c.sp.x, 52, c.sp.y - 4) })).filter((o) => o.s).sort((a, b) => b.s[2] - a.s[2]).forEach(({ c, s }) => {
      const f = Math.max(0, c.p / c.maxP);
      bar(s[0], s[1] - 4, f, f > 0.5 ? '#78b45b' : f > 0.25 ? '#e0b040' : '#e0453a');
      tag(s[0], s[1] - 6, c.needs.map((n) => `${n.done ? '[x]' : '[ ]'} ${n.name}`), { bg: '#e8d3a2', color: '#2a1a10', size: 7.5 });
    });
    S.pets.forEach((p) => {
      if (p.e.hunger <= 0.35) return;
      const s = core.project(p.x, 25, p.y - 4); if (!s || s[2] > 220) return;
      bar(s[0], s[1], 1 - p.e.hunger, p.e.hunger > 0.75 ? '#e04a45' : '#e0b040');
      if (p.e.hunger > 0.7) tag(s[0], s[1] - 1, ['!'], { color: '#ff6a5a', bold: true, size: 9 });
    });
    core.nameTags(this.net || [], 58);
  }
}
