// Draws one outdoor area each frame.
import { M4 } from './renderer.js';
import { People } from './people.js';
import { Presence } from '../core/Presence.js';
import { buildOutdoorModel } from './outdoorModel.js';
import { buildTrain, drawTrain, carX } from './trainModel.js';
import { TRACK_Y } from '../core/Rail.js';
import { animatedMeshes, drawNeko, drawLantern, drawKoi, drawScarer, drawAirship } from './animated.js';

const SKY = {
  Town: { spring: [[0.045, 0.055, 0.13], [0.19, 0.17, 0.29]], winter: [[0.04, 0.07, 0.17], [0.25, 0.31, 0.47]] },
  City: { spring: [[0.06, 0.045, 0.13], [0.36, 0.19, 0.34]], winter: [[0.05, 0.07, 0.17], [0.35, 0.31, 0.47]] },
  Bamboo: { spring: [[0.03, 0.07, 0.11], [0.10, 0.21, 0.23]], winter: [[0.04, 0.08, 0.16], [0.23, 0.33, 0.43]] }
};
const MOON = [0.5, 0.62, -0.6].map((v, _, a) => v / Math.hypot(...a));

// people are built for the cafe's scale; outdoors the camera and doors are smaller
const PERSON = 0.58;

export class OutdoorView {
  constructor(R, textures, scene, actors) {
    this.eye = 29; this.far = 2200; this.speed = 82;
    this.key = scene.skey; this.model = buildOutdoorModel(R, textures, scene.skey, scene.def);
    const n = this.model.lights.length; this.people = new People(R, actors); this.net = [];
    this.train = scene.def.station ? buildTrain(R) : null;
    this.anim = animatedMeshes(R); this.doorOpen = this.model.doors.map(() => 0);
    this.lightPos = new Float32Array((n + 3) * 4); this.lightCol = new Float32Array((n + 3) * 3);
  }

  // every lamp is passed on; the renderer picks the ones that reach each piece of the map
  lights(t, rail) {
    this.model.lights.forEach((l, i) => {
      const f = l.power * (1 + Math.sin(t * 2.4 + i) * 0.025 + Math.sin(t * 9.7 + l.x) * 0.015);
      this.lightPos.set([l.x, l.y, l.z, l.radius], i * 4); this.lightCol.set([l.color[0] * f, l.color[1] * f, l.color[2] * f], i * 3);
    });
    let count = this.model.lights.length;
    if (rail?.visible) { // light spilling from the windows, and the headlamp
      [[rail.x - 150, 20, TRACK_Y - 22, 90, 1.3], [rail.x - 40, 22, TRACK_Y - 20, 100, 0.8], [rail.x + 80, 22, TRACK_Y - 20, 100, 0.8]].forEach(([x, y, z, radius, f]) => {
        this.lightPos.set([x, y, z, radius], count * 4); this.lightCol.set([f, 0.76 * f, 0.46 * f], count * 3); count++;
      });
    }
    return { lightPos: this.lightPos, lightCol: this.lightCol, lightCount: count };
  }

  // sliding doors, lanterns, beckoning cats and the rest
  moving(core, S, v, winter) {
    const R = core.R, M = this.model, A = this.anim, t = v.t, wind = winter && t % 17 < 3.5 ? 2.6 : 1;
    const near = (x, z, range) => Math.hypot(x - v.cam[0], z - v.cam[2]) < range;
    const visitors = [S.player, ...Presence.in(this.key)];
    M.doors.forEach((d, i) => { // automatic doors slide apart for anyone who walks up
      const open = visitors.some((p) => Math.abs(p.x - d.x) < 24 && p.y - d.z > -4 && p.y - d.z < 46) ? 1 : 0;
      this.doorOpen[i] += Math.max(-v.dt * 2.2, Math.min(v.dt * 2.2, open - this.doorOpen[i]));
      if (!near(d.x, d.z, 620)) return;
      const k = this.doorOpen[i], slide = 3.5 + k * k * (3 - 2 * k) * 6.6;
      [-1, 1].forEach((side) => R.draw(A.leaf, M4.model(d.x + side * slide, 0, d.z)));
    });
    M.lanterns.forEach((l) => { if (near(l.x, l.z, 520)) drawLantern(R, A, l.x, l.y, l.z, t, wind); });
    M.cats.forEach((c) => { if (near(c.x, c.z, 420)) drawNeko(R, A, c.x, 7, c.z, Math.PI, t); });
    if (!winter) M.ponds.forEach((p) => { if (near(p.x, p.z, 420)) drawKoi(R, A, p, t); }); // the ponds freeze in winter
    if (this.key === 'Bamboo' && near(852, 306, 500)) drawScarer(R, A, 850, 306, t);
    if (this.key === 'City') drawAirship(R, A, t);
  }

  draw(core, S, v) {
    const R = core.R, M = this.model, winter = v.winter, season = winter ? 'winter' : 'spring';
    const [top, horizon] = SKY[this.key][season];
    R.begin({
      time: v.t, indoor: false, wet: !winter, snow: winter, ao: M.ao, aoRect: M.aoRect, ...this.lights(v.t, S.rail),
      skyAmb: winter ? [0.46, 0.52, 0.68] : [0.40, 0.42, 0.62], groundAmb: winter ? [0.34, 0.34, 0.44] : [0.26, 0.23, 0.31],
      fogColor: horizon, fog: [170, 900, 0.78], sunDir: MOON, sunColor: winter ? [0.22, 0.27, 0.40] : [0.18, 0.20, 0.36]
    });
    R.useScene(v.vp, v.cam, { id: this.key, dir: MOON, half: 300, cx: v.cam[0], cz: v.cam[2], ymax: 1e9 });
    R.draw(M.meshes[season]);
    if (S.rail) drawTrain(R, this.train, S.rail, v.t);
    this.moving(core, S, v, winter);
    this.people.begin();
    this.net = this.people.others(Presence.in(this.key), v.dt, PERSON);
    this.people.end();
    if (core.target && core.playing) {
      const f = core.target.focus;
      R.draw(core.actors.marker, M4.model(f[0], f[1] + 16 + Math.sin(v.t * 5) * 1.5, f[2] + 3, v.t * 2.2, 0.6));
    }
    R.drawShadows(0.6);
    R.drawSky(v.yaw, v.pitch, v.fovy, v.aspect, top, horizon, winter);
    const gust = winter && (v.t % 17) < 3.5;
    R.drawWeather(v.vp, v.cam, v.yaw, winter ? [[1, 1600]] : [[0, 1700], [2, this.key === 'Bamboo' ? 90 : 170]], gust ? 62 : 9);

    const p = core.particles;
    p.reset();
    M.smoke.forEach(([x, y, z], s) => {
      const water = y < 10;
      for (let i = 0; i < 8; i++) {
        const k = (v.t * (water ? 0.22 : 0.14) + i / 8 + s * 0.31) % 1;
        p.push(x + Math.sin(k * 6 + i) * (water ? 14 : 5) * k + (water ? 0 : k * 12), y + k * (water ? 20 : 34), z + Math.cos(k * 5 + i * 2) * 7 * k, (water ? 16 : 7) + k * 13, water ? [0.85, 0.95, 1] : [0.6, 0.6, 0.72], Math.sin(k * Math.PI) * (water ? 0.16 : 0.2));
      }
    });
    p.flush(v.vp, false);
    M.halos.forEach((h) => p.push(h.x, h.y, h.z, h.size, h.color, h.alpha));
    // fireflies in the bamboo on spring nights
    if (this.key === 'Bamboo' && !winter) {
      for (let i = 0; i < 60; i++) {
        const x = 40 + (i * 149) % 880 + Math.sin(v.t * 0.4 + i) * 20, z = 150 + (i * 83) % 300 + Math.cos(v.t * 0.33 + i * 2) * 16;
        p.push(x, 12 + (i % 7) * 5 + Math.sin(v.t * 0.9 + i) * 5, z, 2.6, [0.75, 1, 0.45], Math.max(0, Math.sin(v.t * 1.6 + i * 1.7)) * 0.85);
      }
    }
    if (S.rail?.visible) { // the headlamp's glow
      p.push(carX(S.rail, 0) - 50, 16, TRACK_Y - 3, 34, [1, 0.94, 0.75], 0.5);
    }
    p.flush(v.vp, true);

    // where the moon sits on screen, for the light shafts
    const q = M4.mul(v.vp, M4.model(v.cam[0] + MOON[0] * 1000, v.cam[1] + MOON[1] * 1000, v.cam[2] + MOON[2] * 1000)), w = q[15];
    if (w <= 0) return null;
    const x = q[12] / w, y = q[13] / w, edge = Math.max(Math.abs(x), Math.abs(y));
    return { moon: { uv: [(x + 1) / 2, (y + 1) / 2], strength: Math.max(0, Math.min(1, (1.5 - edge) / 0.6)) * 0.55 } };
  }

  // building names are 3D signboards, so only players need labels
  labels(core) { core.nameTags(this.net, 36); }
}
