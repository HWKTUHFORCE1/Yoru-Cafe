// Inside the train between stations: the carriage, and the world going past the windows.
import { Builder, MAT, M4 } from './renderer.js';
import { People } from './people.js';
import { RIDE } from '../core/Ride.js';
import { CJK } from '../ui/ui.js';

const SEG = RIDE.segment;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export class RideView {
  constructor(R, actors) {
    this.eye = 27; this.far = 1600; this.R = R; this.actors = actors; this.people = new People(R, actors);
    const make = (fn) => { const b = new Builder(); fn(b); return R.mesh(b); };
    const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2, 2);
    this.noShade = R.texture(c);
    this.car = make((b) => this.carriage(b));
    this.strap = make((b) => { b.box(-0.25, -7, -0.25, 0.5, 7, 0.5, { color: '#d8c49a' }); b.box(-1.8, -7.6, -0.4, 3.6, 0.7, 0.8, { color: '#efe4cc' }); b.box(-1.8, -11, -0.4, 0.7, 3.6, 0.8, { color: '#efe4cc' }); b.box(1.1, -11, -0.4, 0.7, 3.6, 0.8, { color: '#efe4cc' }); b.box(-1.8, -11.5, -0.4, 3.6, 0.7, 0.8, { color: '#efe4cc' }); });
    this.scenery = {}; this.variants = new Set(['Town', 'City']); // these come in three layouts
    ['Town', 'City'].forEach((k) => { this.scenery[k] = [0, 1, 2].map((v) => make((b) => (k === 'Town' ? this.country(b, v) : this.city(b, v)))); });
    this.scenery.tunnel = make((b) => this.tunnel(b));
    this.scenery.platform = make((b) => this.platform(b));
    // 3 ceiling lamps
    this.lightPos = new Float32Array([-66, 46, 0, 110, 0, 46, 0, 110, 66, 46, 0, 110]);
    this.lightCol = new Float32Array([0.85, 0.66, 0.44, 0.9, 0.72, 0.5, 0.85, 0.66, 0.44]);
  }

  carriage(b) {
    const wall = '#355f57', trim = '#c89a58', cream = '#efe4cc';
    for (let x = -110; x < 110; x += 11) b.top(x, 0, -22, 11, 44, { color: (x / 11) % 2 ? '#6a4428' : '#744c2e' });
    b.quad([[-110, 52, 22], [110, 52, 22], [110, 52, -22], [-110, 52, -22]], { color: cream });
    [-8, 6].forEach((z) => b.box(-104, 51, z, 208, 0.8, 2, { color: '#fff0c8', emit: 0.95, mat: MAT.UNLIT }));
    [-24, 22].forEach((z) => {
      const inner = z < 0 ? -22 : 21.4;
      b.box(-110, 0, z, 220, 17, 2, { color: wall }); b.box(-110, 42, z, 220, 10, 2, { color: cream });
      b.box(-110, 16.4, inner, 220, 1.4, 0.8, { color: trim }); b.box(-110, 41.4, inner, 220, 1.2, 0.8, { color: trim });
      [-110, -66, -22, 22, 66, 106].forEach((x) => { b.box(x, 17, z, 4, 25, 2, { color: wall }); });
      [-88, -44, 0, 44, 88].forEach((x) => b.box(x - 0.4, 17, z + 0.6, 0.8, 25, 0.8, { color: trim }));
    });
    // end walls with a door and its window
    [-112, 110].forEach((x) => {
      b.box(x, 0, -22, 2, 52, 15, { color: wall }); b.box(x, 0, 7, 2, 52, 15, { color: wall }); b.box(x, 40, -7, 2, 12, 14, { color: wall });
      b.box(x + 0.4, 0, -7, 1.2, 40, 14, { color: '#274840' });
      b.box(x + (x < 0 ? 1.5 : 0.1), 23, -4.5, 0.4, 13, 9, { color: '#101828' });
      b.box(x + (x < 0 ? 1.7 : -0.2), 18, 3.5, 0.5, 4, 1.2, { color: trim });
    });
    // long velvet seats
    [-1, 1].forEach((s) => {
      const z = s < 0 ? -21.4 : 13.4;
      b.box(-100, 0, z + 1, 200, 8, 6, { color: '#4a2e1c' });
      b.box(-100, 8, z, 200, 3.6, 8, { color: '#8a2f3a' });
      b.box(-100, 11.6, s < 0 ? -22 : 19.4, 200, 6.5, 2.6, { color: '#a03a46' });
      [-100, -34, 32, 98].filter((x) => !(s > 0 && x === -34)).forEach((x) => b.box(x, 11.6, z, 2, 6, 8, { color: trim }));
    });
    [-11, 11].forEach((z) => b.box(-104, 43.4, z - 0.5, 208, 1, 1, { color: '#d9a24a' }));
    [-52, 50].forEach((x) => [-12, 12].forEach((z) => b.cyl(x, 0, z, 0.7, 52, { color: '#d9a24a', seg: 8 })));
    // adverts above the windows
    [-88, -44, 0, 44, 88].forEach((x, i) => [-21.7, 21.2].forEach((z, k) => {
      b.box(x - 13, 43.6, z, 26, 6.6, 0.4, { color: ['#f4a7c0', '#9ae0ff', '#ffd98a', '#9be08a', '#e0a070'][(i + k) % 5], emit: 0.25 });
      b.box(x - 9, 45, z + (k ? -0.15 : 0.15), 12, 1, 0.4, { color: '#24150f' }); b.box(x - 9, 47.2, z + (k ? -0.15 : 0.15), 18, 1.4, 0.4, { color: '#24150f' });
    }));
  }

  /* scenery segments run from x = 0 to SEG, on both sides of the line */
  sides(fn) { [-1, 1].forEach((s, k) => fn(s, k)); }
  panes(b, x, y, z, w, color) { b.box(x, y, z, w, 5, 0.6, { color, emit: 0.85, mat: MAT.UNLIT }); }
  country(b, v) {
    this.sides((s, k) => {
      const Z = (d) => s * d, seed = v * 40 + k * 17;
      const near = Math.min(Z(26), Z(400)); b.top(0, -16, near, SEG, 374, { color: k ? '#24402e' : '#1f3a2c' });
      for (let i = 0; i < 3; i++) b.top(i * 80 + 8, -15.6, Math.min(Z(60), Z(110)), 56, 50, { color: '#2a4a5c', mat: MAT.WATER });
      for (let i = 0; i < 3; i++) { // houses
        const x = i * 80 + rnd(seed + i) * 40, d = 130 + rnd(seed + i + 3) * 90, w = 26 + rnd(seed + i + 6) * 20, z = Math.min(Z(d), Z(d + 24));
        b.box(x, -16, z, w, 24, 24, { color: '#5a4434' });
        b.box(x - 3, 8, z - 3, w + 6, 4, 30, { color: '#2a3048' }); b.box(x + 3, 12, z + 4, w - 6, 5, 16, { color: '#222840' });
        const face = s < 0 ? z + 24.2 : z - 0.8;
        this.panes(b, x + 4, -6, face, 6, '#ffd27a'); if (rnd(seed + i + 9) > 0.4) this.panes(b, x + w - 11, -6, face, 6, '#ffbe68');
      }
      for (let i = 0; i < 9; i++) { const x = rnd(seed + i * 5) * SEG, d = 46 + rnd(seed + i * 7) * 260, h = 20 + rnd(seed + i) * 24; b.cyl(x, -16, Z(d), 8 + rnd(i) * 6, h, { color: i % 2 ? '#1d3a2a' : '#264a32', top: 0.5, seg: 6 }); }
      for (let i = 0; i < 2; i++) b.blob(i * 130 + 50 + rnd(seed + i) * 40, -22, Z(380), 110, 60 + rnd(seed + i + 1) * 50, 40, { color: '#26344c', emit: 0.12, seg: 9 });
      b.box(20, -16, Z(36) - 1, 2, 50, 2, { color: '#3b2d24' }); b.box(16, 30, Z(36) - 1, 10, 1.4, 2, { color: '#3b2d24' });
      [30.6, 27].forEach((y) => b.box(0, y, Z(36), SEG, 0.4, 0.4, { color: '#14121a' }));
    });
  }
  city(b, v) {
    this.sides((s, k) => {
      const seed = v * 53 + k * 29, face = (z, d) => (s < 0 ? z + d + 0.2 : z - 0.8);
      b.top(0, -16, Math.min(s * 26, s * 400), SEG, 374, { color: '#242030' });
      b.top(0, -15.7, Math.min(s * 44, s * 66), SEG, 22, { color: '#3a3646', mat: MAT.FLOOR });
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
        const n = seed + row * 11 + i, x = i * 60 + rnd(n) * 14, w = 34 + rnd(n + 1) * 20, d = 80 + row * 92 + rnd(n + 2) * 30;
        const h = (row ? 110 : 52) + rnd(n + 3) * (row ? 150 : 70), z = Math.min(s * d, s * (d + 30));
        b.box(x, -16, z, w, h, 30, { color: ['#242a48', '#2f3560', '#343054', '#1f2c46'][n % 4] });
        for (let y = -6; y < h - 26; y += 13) for (let c = 4; c < w - 6; c += 9) {
          const r = rnd(n * 7 + y * 3 + c); if (r > 0.55) this.panes(b, x + c, y, face(z, 30), 4, r > 0.92 ? '#9ae0ff' : r > 0.86 ? '#ff9ad0' : '#ffd98a');
        }
        if (row === 0 && i % 2 === 0) b.box(x + 3, 6 + rnd(n) * 18, face(z, 30), w - 6, 7, 0.9, { color: rnd(n + 5) > 0.5 ? '#ff6ab8' : '#5ae0ff', emit: 0.95, mat: MAT.UNLIT });
      }
      for (let x = 10; x < SEG; x += 80) { b.box(x, -16, s * 40 - 1, 2, 40, 2, { color: '#3a3646' }); b.box(x - 2, 24, s * 40 - 3, 6, 4, 6, { color: '#ffe6a8', emit: 1, mat: MAT.UNLIT }); }
    });
  }
  tunnel(b) {
    this.sides((s) => {
      const z = Math.min(s * 44, s * 50);
      b.box(0, -18, z, SEG, 100, 6, { color: '#16141c' });
      for (let x = 20; x < SEG; x += 60) { b.box(x, 34, s * 43.4 - 0.4, 12, 3, 0.8, { color: '#ffb45a', emit: 1, mat: MAT.UNLIT }); b.box(x + 30, -18, s * 42 - 1, 4, 100, 2, { color: '#24202c' }); }
    });
    b.box(0, 78, -50, SEG, 4, 100, { color: '#100e16' }); b.top(0, -16, -50, SEG, 100, { color: '#14121a' });
  }
  platform(b) {
    this.sides((s) => {
      b.top(0, -16, Math.min(s * 26, s * 400), SEG, 374, { color: '#2a2830' });
      b.box(0, -16, Math.min(s * 28, s * 74), SEG, 13, 46, { color: '#8a8478' });
      b.box(0, -3, s * 30 - 1.2, SEG, 0.4, 2.4, { color: '#ffd24a', emit: 0.3 });
      for (let x = 30; x < SEG; x += 90) {
        b.box(x, -3, s * 58 - 1.5, 3, 56, 3, { color: '#4a2e1c' });
        b.box(x - 8, 38, s * 52 - 4, 8, 8, 8, { color: '#ffb866', emit: 0.9, mat: MAT.UNLIT });
      }
      b.box(0, 52, Math.min(s * 34, s * 74), SEG, 4, 40, { color: '#5a3a2a' });
      b.box(0, -3, Math.min(s * 74, s * 78), SEG, 40, 4, { color: '#6a4a34' });
    });
  }

  draw(core, S, v) {
    const R = this.R, ride = S.ride, winter = v.winter;
    const top = winter ? [0.04, 0.07, 0.17] : [0.04, 0.05, 0.13], horizon = winter ? [0.26, 0.32, 0.48] : [0.22, 0.18, 0.32];
    R.begin({
      time: v.t, indoor: true, ao: this.noShade, aoRect: [-500, -500, 1000, 1000], fogColor: horizon, fog: [200, 760, 0.72],
      lightPos: this.lightPos, lightCol: this.lightCol, lightCount: 3,
      skyAmb: [0.50, 0.44, 0.52], groundAmb: [0.36, 0.28, 0.30], sunDir: [0.4, 0.7, -0.5], sunColor: [0.06, 0.07, 0.12]
    });
    R.useScene(v.vp, v.cam);
    R.draw(this.car);
    // everything outside slides past toward -X
    const first = Math.floor((ride.dist - 960) / SEG);
    for (let n = first; n <= first + Math.ceil(1920 / SEG); n++) {
      const kind = ride.sceneryAt(n), set = this.scenery[kind];
      R.draw(this.variants.has(kind) ? set[((n % 3) + 3) % 3] : set, M4.model(n * SEG - ride.dist, 0, 0));
    }
    // hand straps swing with the motion
    for (let i = 0; i < 12; i++) {
      const x = -94 + i * 17, z = i % 2 ? 11 : -11;
      const a = Math.sin(v.t * 3.1 + i * 0.35) * 0.16 * ride.speed + ride.accel * 0.35, c = Math.cos(a), n = Math.sin(a);
      R.draw(this.strap, new Float32Array([c, n, 0, 0, -n, c, 0, 0, 0, 0, 1, 0, x, 43.6, z, 1]));
    }
    // fellow passengers, and a cat who travels alone
    const P = this.people, A = this.actors; P.begin();
    const nod = Math.sin(v.t * 2.2) * 0.04 * (0.3 + ride.speed);
    P.draw(A.people.cust[0], 34, -16, Math.PI + nod, 0, 0, 5.2, 0.62);
    P.draw(A.people.cust[2], -62, -16, Math.PI - 0.15 - nod, 0, 0, 5.2, 0.62);
    P.draw(A.people.cust[1], 66, 16, 0.1 + nod, 0, 0, 5.2, 0.62);
    P.end();
    R.character = true;
    R.draw(A.pets.cat.sit, M4.model(4 + Math.sin(v.t * 1.3) * 0.15, 11.6, -16, Math.PI + 0.4, 0.62));
    R.character = false;
    R.drawShadows(0.35);
    R.drawSky(v.yaw, v.pitch, v.fovy, v.aspect, top, horizon, winter);
    return null;
  }

  // destination board and progress, drawn over the picture
  labels(core, S) {
    const g = core.ctx, ride = S.ride;
    g.fillStyle = 'rgba(20,14,10,0.9)'; g.fillRect(202, 62, 236, 38);
    g.fillStyle = '#ffb45a'; g.font = `bold 11px ${CJK}`; g.fillText(`${ride.arrived ? '到着' : '次は'}  ${ride.to.jp}`, 320, 73);
    g.fillStyle = '#fff4c8'; g.font = '8px monospace'; g.fillText(`${ride.arrived ? 'Arriving at' : 'Next stop:'} ${ride.to.name}`, 320, 85);
    g.fillStyle = '#4a3226'; g.fillRect(222, 93, 196, 3); g.fillStyle = '#ffd98a'; g.fillRect(222, 93, 196 * ride.progress, 3);
    const C = S.controls;
    core.tag(320, 306, [`[${C.usingPad ? 'A' : C.usingTouch ? 'SKIP' : 'E / click'}] skip the ride`], { size: 8 });
  }
}
